import { describe, expect, it } from 'vitest';
import { civilFromDays, compileCalendar, daysFromCivil, formatDate, parseDate, toDay, weekday, businessDaysAfter, isBusinessDay, nthBusinessDayBefore, previousBusinessDayOnOrBefore } from '../../src/lib/stack';
import { cfg, rng } from './helpers';

describe('civil dates', () => {
  it('known answers', () => {
    expect(toDay('1970-01-01')).toBe(0);
    expect(weekday(toDay('1970-01-01'))).toBe('thu');
    expect(weekday(toDay('2027-01-01'))).toBe('fri');
    expect(weekday(toDay('2027-03-01'))).toBe('mon');
    expect(weekday(toDay('2028-01-01'))).toBe('sat');
    expect(parseDate('2028-02-29')).not.toBeNull();
    expect(parseDate('2027-02-29')).toBeNull();
    expect(parseDate('2027-13-01')).toBeNull();
    expect(parseDate('2027-1-01')).toBeNull();
    expect(formatDate(toDay('2027-12-31') + 1)).toBe('2028-01-01');
  });
  it('round-trips every day from 1970 to 2199', () => {
    const last = toDay('2199-12-31');
    for (let n = 0; n <= last; n += 1) {
      const { y, m, d } = civilFromDays(n);
      if (daysFromCivil(y, m, d) !== n) throw new Error(`round trip failed at ${n}`);
    }
    expect(last).toBeGreaterThan(80000);
  });
});

describe('business calendar', () => {
  const c = cfg.calendar;
  it('weekends and holidays are not business days', () => {
    expect(isBusinessDay(c, toDay('2027-03-06'))).toBe(false);
    expect(isBusinessDay(c, toDay('2027-05-31'))).toBe(false);
    expect(isBusinessDay(c, toDay('2027-06-01'))).toBe(true);
    expect(formatDate(previousBusinessDayOnOrBefore(c, toDay('2027-07-05')))).toBe('2027-07-02');
  });
  it('refuses an invalid calendar', () => {
    expect(() => compileCalendar({ weekend: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], holidays: [] })).toThrow(/CALENDAR_INVALID/);
    expect(() => compileCalendar({ weekend: ['sat'], holidays: ['2027-02-30'] })).toThrow(/CALENDAR_INVALID/);
    expect(() => compileCalendar({ weekend: ['sat'], holidays: ['2027-05-31', '2027-01-01'] })).toThrow(/CALENDAR_INVALID/);
    expect(() => compileCalendar({ weekend: ['sat', 'sat'], holidays: [] })).toThrow(/CALENDAR_INVALID/);
  });
  it('properties hold on seeded spans (seed 20261208, 500 cases)', () => {
    const r = rng(20261208);
    const base = toDay('2027-01-01');
    for (let i = 0; i < 500; i += 1) {
      const a = base + Math.floor(r() * 700);
      const b = a + Math.floor(r() * 120);
      const cc = b + Math.floor(r() * 120);
      expect(businessDaysAfter(c, a, b) + businessDaysAfter(c, b, cc)).toBe(businessDaysAfter(c, a, cc));
      const n = 1 + Math.floor(r() * 60);
      const d = nthBusinessDayBefore(c, cc, n);
      expect(isBusinessDay(c, d)).toBe(true);
      expect(businessDaysAfter(c, d, cc - 1)).toBe(n - 1);
    }
  });
});
