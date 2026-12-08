// The one place an engine divides (CLAUDE.md non-negotiable 2; stack:lint enforces it).
// Integer division with the remainder dropped, defined only for a non-negative dividend and a positive divisor.
export function idiv(a: number, b: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b <= 0) throw new RangeError(`idiv(${a}, ${b}) outside its domain`);
  return Math.trunc(a / b);
}

export function imod(a: number, b: number): number {
  return a - idiv(a, b) * b;
}

export function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v);
}
