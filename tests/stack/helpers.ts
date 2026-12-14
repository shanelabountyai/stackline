import { loadRawConfig, loadReference } from '../../scripts/stack/cases';
import { compileConfig } from '../../src/lib/stack';

export const raw = loadRawConfig();
export const cfg = compileConfig(raw);
export const ref = loadReference();

/** A small seeded generator (mulberry32) so property tests print and repeat their seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
