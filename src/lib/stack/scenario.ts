// The consolidation scenario (PRD 9.2). Run-rate arithmetic on the inventory, not a forecast.
import type { StackConfig } from './config';
import { toDay } from './dates';
import { activeTools, type Inventory } from './inventory';
import { overlap } from './overlap';
import { noticeDeadlineDay } from './renewal';

export type ScenarioError = { toolId: string; code: 'UNKNOWN_TOOL' | 'TOOL_RETIRED' | 'DUPLICATE_IN_SCENARIO' };
export type ScenarioResult = {
  annualRunRateCents: number;
  avoidableCents: number;
  lockedInCents: number;
  broken: string[];
  retiredWith: string[];
  capabilityGaps: string[];
  overlapsAfter: string[];
};

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function scenario(inv: Inventory, removeIds: readonly string[], cfg: StackConfig, now: string): { errors: ScenarioError[]; result: ScenarioResult | null } {
  const n = toDay(now);
  const errors: ScenarioError[] = [];
  const seen = new Set<string>();
  for (const id of removeIds) {
    const t = inv.tools.find((x) => x.id === id);
    if (!t) errors.push({ toolId: id, code: 'UNKNOWN_TOOL' });
    else if (t.status === 'retired') errors.push({ toolId: id, code: 'TOOL_RETIRED' });
    else if (seen.has(id)) errors.push({ toolId: id, code: 'DUPLICATE_IN_SCENARIO' });
    seen.add(id);
  }
  if (errors.length) return { errors, result: null };

  const active = activeTools(inv.tools);
  const activeIds = new Set(active.map((t) => t.id));
  const removed = active.filter((t) => seen.has(t.id));
  const kept = active.filter((t) => !seen.has(t.id));
  let avoidable = 0;
  let locked = 0;
  for (const t of removed) {
    if (noticeDeadlineDay(t.contract, cfg.calendar) >= n) avoidable += t.contract.annualCostCents;
    else locked += t.contract.annualCostCents;
  }
  const broken: string[] = [];
  const retiredWith: string[] = [];
  for (const i of inv.integrations) {
    if (!activeIds.has(i.from) || !activeIds.has(i.to)) continue; // touches a retired or unknown tool: ignored
    const ends = Number(seen.has(i.from)) + Number(seen.has(i.to));
    if (ends === 1) broken.push(i.id);
    if (ends === 2) retiredWith.push(i.id);
  }
  const before = new Set(active.flatMap((t) => t.capabilities));
  const after = new Set(kept.flatMap((t) => t.capabilities));
  return {
    errors: [],
    result: {
      annualRunRateCents: avoidable + locked,
      avoidableCents: avoidable,
      lockedInCents: locked,
      broken: broken.sort(cmp),
      retiredWith: retiredWith.sort(cmp),
      capabilityGaps: [...before].filter((c) => !after.has(c)).sort(cmp),
      overlapsAfter: overlap(kept, cfg.taxonomy).findings.map((f) => f.capability),
    },
  };
}
