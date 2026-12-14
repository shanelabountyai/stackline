import { describe, expect, it } from 'vitest';
import { runGolden } from '../../scripts/stack/cases';
import { canonical, overlap, renewalCalendar, scenario, shelfwareAll, compileConfig } from '../../src/lib/stack';
import { raw, ref } from './helpers';

// Rebuild every object with its keys in reverse order, recursively; arrays keep their order (it carries meaning).
function reverseKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(reverseKeys);
  if (v === null || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  return Object.fromEntries(Object.keys(o).reverse().map((k) => [k, reverseKeys(o[k])]));
}

const snapshot = (r: typeof raw) => {
  const cfg = compileConfig(r);
  return canonical({
    overlap: overlap(ref.tools, cfg.taxonomy),
    calendar: renewalCalendar(ref.tools, [], cfg, '2027-03-01'),
    scenario: scenario(ref, ['pathwyre', 'brimlark'], cfg, '2027-03-01'),
    shelfware: shelfwareAll(ref.tools, cfg.shelfware),
  });
};

describe('determinism', () => {
  it('two runs give byte-identical canonical output', () => {
    expect(canonical(runGolden())).toBe(canonical(runGolden()));
    expect(snapshot(raw)).toBe(snapshot(raw));
  });
  it('configuration with its keys reordered gives byte-identical output (the shuffle test)', () => {
    const shuffled = reverseKeys(raw) as typeof raw;
    expect(Object.keys(shuffled.renewal as object)).toEqual(Object.keys(raw.renewal as object).reverse());
    expect(snapshot(shuffled)).toBe(snapshot(raw));
    expect(canonical(runGolden(shuffled))).toBe(canonical(runGolden(raw)));
  });
  it('canonical JSON sorts keys and drops undefined', () => {
    expect(canonical({ b: 1, a: [{ d: undefined, c: null }] })).toBe('{"a":[{"c":null}],"b":1}');
  });
});
