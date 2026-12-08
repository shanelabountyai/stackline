import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { orgTables } from '../../scripts/rls-policies';

// PHASE-2-PLAN 2.6, Phase 2 exit criterion 1. Read from the source, so a change that breaks CLAUDE.md rule 3 (nothing
// derived is stored) or rule 4 (decisions are append-only) fails here before any database is involved.
const schema = readFileSync('prisma/schema/stack.prisma', 'utf8');
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name = '', body = '']) => ({
  name,
  fields: body.split('\n').map((l) => /^\s*(\w+)\s+\S/.exec(l)?.[1]).filter((f): f is string => !!f && !f.startsWith('@@')),
}));
const DERIVED = /status|deadline|daysLeft|days_left|left|finding|overlap|orphan|shelfware|saving|avoidable|lockedIn|risk|current/i;
const MODELS = ['StackPerson', 'StackTool', 'StackIntegration', 'StackDecision', 'StackImportBatch', 'StackConfigVersion'];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []));

describe('stack schema (rule 3)', () => {
  it('has the six Phase 2 models', () => expect(models.map((m) => m.name)).toEqual(MODELS));

  it('has no column whose name says it holds a derived value', () => {
    const hits = models.flatMap((m) => m.fields.filter((f) => DERIVED.test(f)).map((f) => `${m.name}.${f}`));
    expect(hits).toEqual([]);
  });

  it('the scan sees a derived column when one is there (control)', () => {
    const planted = ['status', 'noticeDeadline', 'businessDaysLeft', 'findings', 'savingsCents', 'avoidableCents', 'atRisk', 'currentDecision'];
    expect(planted.filter((f) => DERIVED.test(f))).toEqual(planted);
  });

  it('every stack model has a required orgId and a generated RLS policy', () => {
    const stack = orgTables().filter((t) => MODELS.includes(t.model));
    expect(stack.map((t) => [t.model, t.nullable])).toEqual(MODELS.map((m) => [m, false]));
    const policies = readdirSync('prisma/migrations')
      .filter((d) => d.includes('rls_policies'))
      .map((d) => readFileSync(`prisma/migrations/${d}/migration.sql`, 'utf8'))
      .join('\n');
    for (const t of stack) expect(policies).toContain(`CREATE POLICY org_isolation ON "${t.table}"`);
  });

  it('every stack model has an export entry and a harness row', () => {
    const hooks = readFileSync('src/app/export-hooks.ts', 'utf8');
    const harness = readFileSync('tests/fixtures/app.ts', 'utf8');
    const camel = (m: string) => m[0]!.toLowerCase() + m.slice(1);
    expect(MODELS.filter((m) => !hooks.includes(`name: '${m}'`))).toEqual([]);
    expect(MODELS.filter((m) => !harness.includes(`db.${camel(m)}.create(`))).toEqual([]);
  });
});

describe('decisions are append-only (rule 4)', () => {
  const write = (model: string) =>
    new RegExp(`${model}\\s*\\.\\s*(create|createMany|createManyAndReturn|update|updateMany|upsert|delete|deleteMany)\\b|(INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+"StackDecision"`, 'i');
  const src = walk('src').filter((f) => !f.startsWith('src/generated/'));

  it('only src/app/stack/store.ts writes StackDecision', () => {
    expect(src.filter((f) => write('stackDecision').test(readFileSync(f, 'utf8')))).toEqual(['src/app/stack/store.ts']);
  });

  it('nothing updates or deletes a decision or a configuration version', () => {
    const edit = /(stackDecision|stackConfigVersion)\s*\.\s*(update|updateMany|upsert|delete|deleteMany)\b/;
    expect(src.filter((f) => edit.test(readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('the migration installs the trigger on both tables', () => {
    const init = readdirSync('prisma/migrations').find((d) => d.endsWith('_stack_init'))!;
    const sql = readFileSync(`prisma/migrations/${init}/migration.sql`, 'utf8');
    for (const t of ['StackDecision', 'StackConfigVersion']) expect(sql).toMatch(new RegExp(`BEFORE UPDATE OR DELETE ON "${t}"`));
  });
});
