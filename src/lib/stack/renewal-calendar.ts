// The renewal calendar (PRD 9.1).
import type { StackConfig } from './config';
import { formatDate, toDay } from './dates';
import type { DecisionEntry } from './decisions';
import { activeTools, type Tool } from './inventory';
import { renewalStatus, type RenewalStatusCode } from './renewal';

export type CalendarEntry = { toolId: string; renewalDate: string; deadline: string; status: RenewalStatusCode; annualCostCents: number };
export type CalendarMonth = { month: string; totalCents: number; toolIds: string[] };
export type RenewalCalendar = { horizonEnd: string; entries: CalendarEntry[]; months: CalendarMonth[]; totalCents: number };

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function renewalCalendar(tools: readonly Tool[], decisions: readonly DecisionEntry[], cfg: StackConfig, now: string): RenewalCalendar {
  const n = toDay(now);
  const end = n + cfg.renewal.calendarHorizonDays;
  const entries: CalendarEntry[] = activeTools(tools)
    .filter((t) => {
      const r = toDay(t.contract.renewalDate);
      return n <= r && r <= end;
    })
    .map((t) => {
      const s = renewalStatus(t, decisions, cfg, now);
      return { toolId: t.id, renewalDate: s.renewalDate, deadline: s.deadline, status: s.status, annualCostCents: t.contract.annualCostCents };
    })
    .sort((a, b) => cmp(a.renewalDate, b.renewalDate) || cmp(a.deadline, b.deadline) || cmp(a.toolId, b.toolId));
  const months: CalendarMonth[] = [];
  for (const e of entries) {
    const month = e.renewalDate.slice(0, 7);
    let m = months.find((x) => x.month === month);
    if (!m) months.push((m = { month, totalCents: 0, toolIds: [] }));
    m.totalCents += e.annualCostCents;
    m.toolIds.push(e.toolId);
  }
  return { horizonEnd: formatDate(end), entries, months, totalCents: entries.reduce((s, e) => s + e.annualCostCents, 0) };
}
