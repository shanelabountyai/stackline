// The business calendar (PRD section 5): weekend days and an org holiday list, both data.
import { WEEKDAYS, formatDate, parseDate, weekday, type Weekday } from './dates';

export type CalendarConfig = { weekend: Weekday[]; holidays: string[] };
export type BusinessCalendar = { weekend: ReadonlySet<Weekday>; holidays: ReadonlySet<number> };

export class StackConfigError extends Error {
  constructor(public readonly code: string, detail: string) {
    super(`${code}: ${detail}`);
  }
}

// A walk longer than this means the calendar has (almost) no business days: refuse rather than loop.
const MAX_WALK = 3660;

export function compileCalendar(cfg: CalendarConfig): BusinessCalendar {
  const weekend = new Set<Weekday>();
  for (const w of cfg.weekend) {
    if (!WEEKDAYS.includes(w) || weekend.has(w)) throw new StackConfigError('CALENDAR_INVALID', `weekend day ${w}`);
    weekend.add(w);
  }
  if (weekend.size === 7) throw new StackConfigError('CALENDAR_INVALID', 'every day is a weekend day');
  const holidays = new Set<number>();
  let prev = -1;
  for (const h of cfg.holidays) {
    const n = parseDate(h);
    if (n === null) throw new StackConfigError('CALENDAR_INVALID', `holiday ${h} is not a date`);
    if (n <= prev) throw new StackConfigError('CALENDAR_INVALID', `holidays must be sorted and unique (${h})`);
    holidays.add(n);
    prev = n;
  }
  return { weekend, holidays };
}

export function isBusinessDay(cal: BusinessCalendar, d: number): boolean {
  return !cal.weekend.has(weekday(d)) && !cal.holidays.has(d);
}

export function previousBusinessDayOnOrBefore(cal: BusinessCalendar, d: number): number {
  for (let x = d, i = 0; i < MAX_WALK; x -= 1, i += 1) if (isBusinessDay(cal, x)) return x;
  throw new StackConfigError('CALENDAR_EXHAUSTED', `no business day within ${MAX_WALK} days before ${formatDate(d)}`);
}

/** The n-th business day strictly before d (n >= 1). */
export function nthBusinessDayBefore(cal: BusinessCalendar, d: number, n: number): number {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError(`n must be >= 1, got ${n}`);
  let seen = 0;
  for (let x = d - 1, i = 0; i < MAX_WALK * 2; x -= 1, i += 1) {
    if (isBusinessDay(cal, x)) {
      seen += 1;
      if (seen === n) return x;
    }
  }
  throw new StackConfigError('CALENDAR_EXHAUSTED', `fewer than ${n} business days before ${formatDate(d)}`);
}

/** Count of business days x with a < x <= b; 0 when b <= a. */
export function businessDaysAfter(cal: BusinessCalendar, a: number, b: number): number {
  let n = 0;
  for (let x = a + 1; x <= b; x += 1) if (isBusinessDay(cal, x)) n += 1;
  return n;
}
