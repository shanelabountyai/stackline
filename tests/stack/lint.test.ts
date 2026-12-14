import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const lint = (dir?: string) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/stack/lint.ts', ...(dir ? [dir] : [])], { encoding: 'utf8' });

describe('stack:lint', () => {
  it('is clean on src/lib/stack', () => {
    const r = lint();
    expect(r.stdout).toMatch(/0 problems/);
    expect(r.status).toBe(0);
  });
  it('goes red on each forbidden thing (negative control)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'stack-lint-'));
    writeFileSync(join(dir, 'bad.ts'), [
      "import { readFileSync } from 'node:fs';",
      'export const a = new Date();',
      'export const b = Math.random();',
      'export const c = process.env.X;',
      'export const d = 7 / 2;',
      "export const e = parseFloat('1.5');",
      '',
    ].join('\n'));
    const r = lint(dir);
    expect(r.status).toBe(1);
    for (const s of ["import 'node:fs'", ': Date', 'Math.random', 'process.env', "'/' outside idiv", 'parseFloat']) expect(r.stdout).toContain(s);
  }, 60_000);
});
