import { describe, expect, it } from 'vitest';
import { runGolden } from '../../scripts/stack/cases';

describe('golden cases from the PRD', () => {
  const results = runGolden();
  it('runs all 56 worked examples', () => {
    expect(results).toHaveLength(56);
    expect(new Set(results.map((r) => r.id)).size).toBe(56);
  });
  for (const r of results) it(`${r.id} (${r.family})`, () => expect(r.diffs).toEqual([]));
});
