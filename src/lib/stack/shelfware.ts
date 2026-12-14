// Shelfware (PRD section 7). The idle cost is an estimate at the average seat price, not a quote or a saving.
import type { ShelfwareRules } from './config';
import { activeTools, byId, type Tool } from './inventory';
import { idiv } from './num';

export type ShelfwareResult = {
  toolId: string;
  status: 'flagged' | 'clear' | 'not_evaluated';
  skip: 'not_per_seat' | 'below_min_seats' | null;
  reasons: ('unassigned' | 'inactive')[];
  unassignedBps: number | null;
  inactiveBps: number | null;
  unusedSeats: number | null;
  idleCostCents: number | null;
};

export function shelfware(tool: Tool, rules: ShelfwareRules): ShelfwareResult {
  const skipped = (skip: 'not_per_seat' | 'below_min_seats'): ShelfwareResult => ({
    toolId: tool.id, status: 'not_evaluated', skip, reasons: [], unassignedBps: null, inactiveBps: null, unusedSeats: null, idleCostCents: null,
  });
  if (tool.licenceModel !== 'per_seat' || tool.seats === null) return skipped('not_per_seat');
  const { purchased, assigned, active } = tool.seats;
  if (purchased < rules.minSeats) return skipped('below_min_seats');
  const unassignedBps = idiv((purchased - assigned) * 10000, purchased);
  const inactiveBps = assigned === 0 ? null : idiv((assigned - active) * 10000, assigned);
  const reasons: ShelfwareResult['reasons'] = [];
  if (unassignedBps >= rules.unassignedThresholdBps) reasons.push('unassigned');
  if (inactiveBps !== null && inactiveBps >= rules.inactiveThresholdBps) reasons.push('inactive');
  const unusedSeats = purchased - active;
  return {
    toolId: tool.id,
    status: reasons.length ? 'flagged' : 'clear',
    skip: null,
    reasons,
    unassignedBps,
    inactiveBps,
    unusedSeats,
    idleCostCents: idiv(tool.contract.annualCostCents * unusedSeats, purchased),
  };
}

export function shelfwareAll(tools: readonly Tool[], rules: ShelfwareRules): ShelfwareResult[] {
  return [...activeTools(tools)].sort(byId).map((t) => shelfware(t, rules));
}
