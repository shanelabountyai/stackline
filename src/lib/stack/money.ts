// Money as integer cents (PRD design rule 2; import rule in PRD 11.1).
import { idiv, imod } from './num';

/** The largest cents value the store's 32-bit INTEGER column holds: $21,474,836.47 (D-082). */
export const MAX_CENTS = 2_147_483_647;

const MONEY = /^\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

/** Optional `$`, digits with optional comma grouping in threes, optional `.` and 1 or 2 digits. Null if refused. */
export function parseMoney(s: string): number | null {
  const m = MONEY.exec(s.trim());
  if (!m) return null;
  const whole = Number(m[1]!.replaceAll(',', ''));
  const frac = m[2] === undefined ? 0 : m[2].length === 1 ? Number(m[2]) * 10 : Number(m[2]);
  const cents = whole * 100 + frac;
  return Number.isSafeInteger(cents) ? cents : null;
}

/** `$` + whole dollars with comma grouping + `.` + two-digit cents. */
export function formatMoney(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError(`cents must be a non-negative integer, got ${cents}`);
  const dollars = idiv(cents, 100);
  const rem = cents - dollars * 100;
  const digits = String(dollars);
  let grouped = '';
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && imod(digits.length - i, 3) === 0) grouped += ',';
    grouped += digits[i];
  }
  return `$${grouped}.${String(rem).padStart(2, '0')}`;
}
