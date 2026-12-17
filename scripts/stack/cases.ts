// The golden runner: loads config/stack/ and fixtures/golden/, runs every case through the engines, and compares only
// the keys each case states (PRD 16, PHASE-1-PLAN "How the fixtures are made"). Used by stack:eval and tests/stack.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FakeModel,
  canonical,
  categorise,
  compileConfig,
  orphanCode,
  orphans,
  overlap,
  previewImport,
  recordDecision,
  renewalBrief,
  renewalCalendar,
  renewalStatus,
  scenario,
  shelfware,
  validateTool,
  currentDecision,
  type FakeResponse,
  type Inventory,
  type RawConfig,
  type StackConfig,
  type Tool,
} from '../../src/lib/stack';

const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as unknown;
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export function loadRawConfig(dir = 'config/stack'): RawConfig {
  return {
    taxonomy: readJson(join(dir, 'taxonomy.json')),
    calendar: readJson(join(dir, 'calendar.json')),
    renewal: readJson(join(dir, 'renewal.json')),
    shelfware: readJson(join(dir, 'shelfware.json')),
    keywords: readJson(join(dir, 'assist-keywords.json')),
  };
}

export function loadReference(dir = 'fixtures/golden'): Inventory {
  const r = readJson(join(dir, 'reference.json')) as Any;
  return { people: r.people, tools: r.tools, integrations: r.integrations };
}

export type CaseResult = { family: string; id: string; pass: boolean; diffs: string[] };

export function compare(expected: Any, actual: Any): string[] {
  const diffs: string[] = [];
  const keys = Object.keys(expected).sort();
  // Review 2026-12-15, item 12: a case that states nothing, or a key the engine no longer returns, is a difference.
  if (keys.length === 0) diffs.push('the case states no expected value');
  for (const k of keys) {
    if (actual === null || typeof actual !== 'object' || !(k in actual)) {
      diffs.push(`${k}: expected ${canonical(expected[k])}, but the result has no such key`);
      continue;
    }
    const e = canonical(expected[k]);
    const a = canonical(actual[k]);
    if (e !== a) diffs.push(`${k}: expected ${e}, got ${a}`);
  }
  return diffs;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function runGolden(rawConfig: RawConfig = loadRawConfig(), dir = 'fixtures/golden', fakePath = 'fixtures/assist/fake-model.json'): CaseResult[] {
  const cfg: StackConfig = compileConfig(rawConfig);
  const ref = loadReference(dir);
  const fam = (f: string) => readJson(join(dir, `${f}.json`)) as Any;
  const out: CaseResult[] = [];
  const push = (family: string, id: string, expected: Any, actual: Any) => {
    const diffs = compare(expected, actual);
    out.push({ family, id, pass: diffs.length === 0, diffs });
  };
  const refTool = (id: string) => ref.tools.find((t) => t.id === id)!;

  for (const c of fam('renewal').cases) push('renewal', c.id, c.expected, renewalStatus(c.tool, c.decisions, cfg, c.now));

  for (const c of fam('shelfware').cases) {
    const tool: Tool = c.referenceTool ? refTool(c.referenceTool) : c.tool;
    const v = validateTool(tool, cfg.taxonomy);
    push('shelfware', c.id, c.expected, v ? { validation: v } : { validation: null, ...shelfware(tool, cfg.shelfware) });
  }

  for (const c of fam('overlap').cases) {
    const raw = clone(rawConfig) as Any;
    for (const [id, patch] of Object.entries(c.taxonomyPatch as Record<string, Any>)) {
      const cap = raw.taxonomy.capabilities.find((x: Any) => x.id === id);
      Object.assign(cap, patch);
    }
    const r = overlap(ref.tools, compileConfig(raw as RawConfig).taxonomy);
    push('overlap', c.id, c.expected, { ...r, distinctToolCount: r.distinctToolIds.length });
  }

  for (const c of fam('orphans').cases) {
    if (c.toolId === null) push('orphans', c.id, c.expected, { orphans: orphans(ref.tools, ref.people) });
    else push('orphans', c.id, c.expected, { code: orphanCode({ ...refTool(c.toolId), ...c.toolPatch }, ref.people) });
  }

  for (const c of fam('calendar').cases) push('calendar', c.id, c.expected, renewalCalendar(ref.tools, c.decisions, cfg, c.now));

  for (const c of fam('scenario').cases) {
    const r = scenario(ref, c.remove, cfg, c.now);
    // A result case states only some keys of the result (CS-04), so the comparison is inside it.
    if (c.expected.errors) push('scenario', c.id, c.expected, r);
    else push('scenario', c.id, c.expected.result, r.result ?? {});
  }

  for (const c of fam('decisions').cases) {
    const r = recordDecision(c.trail, c.attempt, c.actor, ref.tools, c.now);
    const after = r.entry ? [...c.trail, r.entry] : c.trail;
    const cur = currentDecision(after, c.attempt.toolId, c.attempt.renewalDate);
    push('decisions', c.id, c.expected, { code: r.code, seq: r.entry?.seq, supersedes: r.entry?.supersedes, currentSeq: cur?.seq, currentKind: cur?.kind });
  }

  const im = fam('import');
  const main = previewImport(im.file, cfg.taxonomy, ref.people);
  for (const c of im.cases) {
    if (c.file) {
      const p = previewImport(c.file, cfg.taxonomy, ref.people);
      push('import', c.id, c.expected, p);
    } else if (c.line === null) {
      push('import', c.id, c.expected, main);
    } else {
      const row = main.rows.find((r) => r.line === c.line);
      push('import', c.id, c.expected, row ?? {});
    }
  }

  const model = new FakeModel((readJson(fakePath) as { responses: FakeResponse[] }).responses);
  for (const c of fam('assist').cases) {
    if (c.task === 'categorise') push('assist', c.id, c.expected, categorise(c.description, model, cfg.taxonomy, cfg.keywords));
    else push('assist', c.id, c.expected, renewalBrief(ref, c.decisions, c.toolId, cfg, model, c.now));
  }
  return out;
}
