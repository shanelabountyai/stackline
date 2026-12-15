// The inventory model (PRD 4.2).
import { parseDate } from './dates';
import { MAX_CENTS } from './money';
import { isInt } from './num';
import type { Taxonomy } from './config';

export type Person = { id: string; name: string; email: string; active: boolean };
export type Seats = { purchased: number; assigned: number; active: number };
export type Contract = { renewalDate: string; noticeDays: number; noticeBasis: 'calendar' | 'business'; autoRenew: boolean; annualCostCents: number };
export type Tool = {
  id: string;
  vendor: string;
  product: string;
  status: 'active' | 'retired';
  capabilities: string[];
  ownerId: string | null;
  licenceModel: 'per_seat' | 'flat';
  seats: Seats | null;
  contract: Contract;
};
export type Integration = { id: string; from: string; to: string; label: string };
export type Inventory = { people: Person[]; tools: Tool[]; integrations: Integration[] };

export const displayName = (t: Pick<Tool, 'vendor' | 'product'>) => `${t.vendor} ${t.product}`;
export const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const activeTools = (tools: readonly Tool[]) => tools.filter((t) => t.status === 'active');

/** Bounds shared with the import (PRD 11.1): seat counts and the renewal year (D-082). */
export const MAX_SEATS = 1_000_000;
const inImportYears = (date: string) => date >= '2000-01-01' && date <= '2099-12-31';

export function seatsConsistent(s: Seats): boolean {
  return [s.purchased, s.assigned, s.active].every((n) => isInt(n) && n >= 0) && s.purchased >= s.assigned && s.assigned >= s.active;
}

/** First failing code (PRD 4.2), or null. */
export function validateTool(t: Tool, taxonomy: Taxonomy): string | null {
  if (t.capabilities.length === 0 || t.capabilities.some((c) => !taxonomy.byId.has(c))) return 'CAPABILITY_UNKNOWN';
  if (t.licenceModel === 'per_seat' && t.seats === null) return 'SEATS_REQUIRED';
  if (t.seats !== null && (!seatsConsistent(t.seats) || t.seats.purchased > MAX_SEATS)) return 'SEATS_INCONSISTENT';
  if (!isInt(t.contract.noticeDays) || t.contract.noticeDays < 1 || t.contract.noticeDays > 365) return 'NOTICE_OUT_OF_RANGE';
  if (!isInt(t.contract.annualCostCents) || t.contract.annualCostCents < 0 || t.contract.annualCostCents > MAX_CENTS) return 'MONEY_INVALID';
  if (parseDate(t.contract.renewalDate) === null || !inImportYears(t.contract.renewalDate)) return 'DATE_INVALID';
  return null;
}

/** A new tool's id (D-045): vendor and product as a lower-case slug, `-2`, `-3` on a clash with `taken`. */
export function slugFor(vendor: string, product: string, taken: ReadonlySet<string>): string {
  const base = `${vendor} ${product}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'tool';
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export function validateIntegration(i: Integration, tools: readonly Tool[]): boolean {
  const ids = new Set(tools.map((t) => t.id));
  return ids.has(i.from) && ids.has(i.to) && i.from !== i.to;
}
