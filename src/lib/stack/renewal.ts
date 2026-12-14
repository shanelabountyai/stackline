// Notice deadlines and renewal status (PRD section 6).
import { businessDaysAfter, nthBusinessDayBefore, previousBusinessDayOnOrBefore, type BusinessCalendar } from './calendar';
import type { StackConfig } from './config';
import { formatDate, toDay } from './dates';
import { currentDecision, type DecisionEntry } from './decisions';
import { activeTools, byId, type Contract, type Tool } from './inventory';

export type RenewalStatusCode = 'retired' | 'renewal_past' | 'decided' | 'missed' | 'at_risk' | 'ok';
export type RenewalStatus = { toolId: string; renewalDate: string; deadline: string; businessDaysLeft: number | null; status: RenewalStatusCode };

export function noticeDeadlineDay(c: Contract, cal: BusinessCalendar): number {
  const r = toDay(c.renewalDate);
  return c.noticeBasis === 'calendar' ? previousBusinessDayOnOrBefore(cal, r - c.noticeDays) : nthBusinessDayBefore(cal, r, c.noticeDays);
}

export const noticeDeadline = (c: Contract, cal: BusinessCalendar): string => formatDate(noticeDeadlineDay(c, cal));

export function businessDaysLeft(c: Contract, cal: BusinessCalendar, now: string): number | null {
  const n = toDay(now);
  const d = noticeDeadlineDay(c, cal);
  return n <= d ? businessDaysAfter(cal, n, d) : null;
}

export function renewalStatus(tool: Tool, decisions: readonly DecisionEntry[], cfg: StackConfig, now: string): RenewalStatus {
  const n = toDay(now);
  const r = toDay(tool.contract.renewalDate);
  const d = noticeDeadlineDay(tool.contract, cfg.calendar);
  const left = n <= d ? businessDaysAfter(cfg.calendar, n, d) : null;
  let status: RenewalStatusCode;
  if (tool.status === 'retired') status = 'retired';
  else if (r < n) status = 'renewal_past';
  else if (currentDecision(decisions, tool.id, tool.contract.renewalDate)) status = 'decided';
  else if (n > d) status = 'missed';
  else if (left !== null && left <= cfg.renewal.riskWindowBusinessDays) status = 'at_risk';
  else status = 'ok';
  return { toolId: tool.id, renewalDate: tool.contract.renewalDate, deadline: formatDate(d), businessDaysLeft: left, status };
}

/** Every active tool's status, sorted by tool id. Retired tools are left out. */
export function renewalStatuses(tools: readonly Tool[], decisions: readonly DecisionEntry[], cfg: StackConfig, now: string): RenewalStatus[] {
  return [...activeTools(tools)].sort(byId).map((t) => renewalStatus(t, decisions, cfg, now));
}
