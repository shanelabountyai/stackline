// The CSV import preview (PRD 11). Writes nothing: it returns what a commit would write, and why rows are refused.
import { normKey, type Taxonomy } from './config';
import { parseCsv } from './csv';
import { daysFromCivil, formatDate, isValidCivil } from './dates';
import type { Person, Seats, Tool } from './inventory';
import { MAX_CENTS, parseMoney } from './money';

export const REQUIRED_COLUMNS = ['vendor', 'product', 'capabilities', 'renewal_date', 'notice_days', 'annual_cost', 'licence_model'] as const;
export const OPTIONAL_COLUMNS = ['owner_email', 'notice_basis', 'seats_purchased', 'seats_assigned', 'seats_active', 'auto_renew'] as const;
const KNOWN = new Set<string>([...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]);
/** The longest vendor or product a row may give (PRD 11.1); a tool edit applies the same limit (D-091). */
export const MAX_NAME_LENGTH = 80;

export type ImportIssue = { code: string; column: string | null; piece?: string; ofLine?: number; toolId?: string };
export type FileIssue = { code: string; columns?: string[]; line?: number };
export type ImportedTool = {
  vendor: string;
  product: string;
  capabilities: string[];
  ownerId: string | null;
  renewalDate: string;
  noticeDays: number;
  noticeBasis: 'calendar' | 'business';
  seats: Seats | null;
  annualCostCents: number;
  licenceModel: 'per_seat' | 'flat';
  autoRenew: boolean;
};
export type ImportRow = { line: number; status: 'ok' | 'error'; tool: ImportedTool | null; errors: ImportIssue[]; warnings: ImportIssue[] };
export type ImportPreview = {
  fileErrors: FileIssue[];
  fileWarnings: FileIssue[];
  rows: ImportRow[];
  summary: { dataRows: number; ok: number; withErrors: number; warnings: number; commitAllowed: boolean };
};

const normHeader = (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_');
const DIGITS = /^\d+$/;
const US_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` or `M/D/YYYY`, a real date, year 2000 to 2099 (PRD 11.1). */
export function parseImportDate(s: string): string | null {
  let y: number, m: number, d: number;
  const iso = ISO_DATE.exec(s);
  const us = US_DATE.exec(s);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (us) [m, d, y] = [Number(us[1]), Number(us[2]), Number(us[3])];
  else return null;
  if (y < 2000 || y > 2099 || !isValidCivil(y, m, d)) return null;
  return formatDate(daysFromCivil(y, m, d));
}

function parseBool(s: string): boolean | null {
  const v = s.toLowerCase();
  if (v === '') return true;
  if (['yes', 'true', 'y', '1'].includes(v)) return true;
  if (['no', 'false', 'n', '0'].includes(v)) return false;
  return null;
}

const dupKey = (vendor: string, product: string) => JSON.stringify([normKey(vendor), normKey(product)]);

type Named = Pick<Tool, 'id' | 'vendor' | 'product' | 'status'>;

/**
 * The import's vendor and product rules for a tool edit (review 2026-12-15 item 6, D-091): vendor, then product, must
 * be present and at most MAX_NAME_LENGTH characters once trimmed; an active tool may not share its vendor and product,
 * compared as the import compares them, with another active tool (D-044). A retired tool takes part in no
 * duplicate check, but its vendor and product must still be present and within the limit.
 * Returns the first issue, in the import's order, or null.
 */
export function toolNameIssue(edited: Named, stored: readonly Named[]): ImportIssue | null {
  const vendor = edited.vendor.trim();
  const product = edited.product.trim();
  for (const [c, v] of [['vendor', vendor], ['product', product]] as const) {
    if (v === '') return { code: 'MISSING_FIELD', column: c };
    if (v.length > MAX_NAME_LENGTH) return { code: 'BAD_VALUE', column: c };
  }
  if (edited.status !== 'active') return null;
  const key = dupKey(vendor, product);
  const other = stored.find((t) => t.status === 'active' && t.id !== edited.id && dupKey(t.vendor, t.product) === key);
  return other ? { code: 'DUPLICATE_TOOL', column: null, toolId: other.id } : null;
}

const empty = (summary = { dataRows: 0, ok: 0, withErrors: 0, warnings: 0, commitAllowed: false }) => summary;

/** `stored`: the org's tools; a row naming an active one is DUPLICATE_TOOL with its id (D-044). */
export function previewImport(
  text: string,
  taxonomy: Taxonomy,
  people: readonly Person[],
  stored: readonly Named[] = [],
): ImportPreview {
  const parsed = parseCsv(text);
  if (!parsed.ok) return { fileErrors: [{ code: 'CSV_MALFORMED', line: parsed.line }], fileWarnings: [], rows: [], summary: empty() };
  const [headerRec, ...body] = parsed.records;
  const header = (headerRec?.fields ?? []).map(normHeader);

  const fileErrors: FileIssue[] = [];
  const fileWarnings: FileIssue[] = [];
  const dupes = [...new Set(header.filter((h, i) => h !== '' && header.indexOf(h) !== i))];
  if (dupes.length) fileErrors.push({ code: 'DUPLICATE_COLUMN', columns: dupes });
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) fileErrors.push({ code: 'MISSING_COLUMN', columns: [...missing] });
  const unknown = header.filter((h) => !KNOWN.has(h));
  if (unknown.length) fileWarnings.push({ code: 'UNKNOWN_COLUMN', columns: unknown });
  if (fileErrors.length) return { fileErrors, fileWarnings, rows: [], summary: empty() };

  const col = new Map(header.map((h, i) => [h, i] as const));
  const peopleByEmail = new Map(people.map((p) => [p.email.trim().toLowerCase(), p] as const));
  const seenKeys = new Map<string, number>();
  const storedKeys = new Map(stored.filter((t) => t.status === 'active').map((t) => [dupKey(t.vendor, t.product), t.id] as const));
  const rows: ImportRow[] = [];

  for (const rec of body) {
    if (rec.fields.every((f) => f.trim() === '')) continue; // blank line, or only commas and spaces
    if (rec.fields.length !== header.length) {
      rows.push({ line: rec.line, status: 'error', tool: null, errors: [{ code: 'BAD_ROW_SHAPE', column: null }], warnings: [] });
      continue;
    }
    const get = (c: string) => {
      const i = col.get(c);
      return i === undefined ? '' : rec.fields[i]!.trim();
    };
    const errors: ImportIssue[] = [];
    const warnings: ImportIssue[] = [];
    const err = (code: string, column: string | null, extra: Partial<ImportIssue> = {}) => errors.push({ code, column, ...extra });

    const vendor = get('vendor');
    const product = get('product');
    for (const [c, v] of [['vendor', vendor], ['product', product]] as const) {
      if (v === '') err('MISSING_FIELD', c);
      else if (v.length > MAX_NAME_LENGTH) err('BAD_VALUE', c);
    }

    const capabilities: string[] = [];
    const pieces = get('capabilities').split(';').map((p) => p.trim()).filter(Boolean);
    if (pieces.length === 0) err('MISSING_FIELD', 'capabilities');
    for (const p of pieces) {
      const id = taxonomy.lookup.get(normKey(p));
      if (id === undefined) err('UNKNOWN_CAPABILITY', 'capabilities', { piece: p });
      else if (!capabilities.includes(id)) capabilities.push(id);
    }
    capabilities.sort();

    let ownerId: string | null = null;
    const email = get('owner_email').toLowerCase();
    if (email === '') warnings.push({ code: 'NO_OWNER', column: 'owner_email' });
    else {
      const p = peopleByEmail.get(email);
      if (!p) warnings.push({ code: 'OWNER_UNKNOWN', column: 'owner_email' });
      else {
        ownerId = p.id;
        if (!p.active) warnings.push({ code: 'OWNER_INACTIVE', column: 'owner_email' });
      }
    }

    const rawDate = get('renewal_date');
    const renewalDate = rawDate === '' ? null : parseImportDate(rawDate);
    if (rawDate === '') err('MISSING_FIELD', 'renewal_date');
    else if (renewalDate === null) err('BAD_DATE', 'renewal_date');

    const rawNotice = get('notice_days');
    const noticeDays = DIGITS.test(rawNotice) ? Number(rawNotice) : null;
    if (rawNotice === '') err('MISSING_FIELD', 'notice_days');
    else if (noticeDays === null || noticeDays < 1 || noticeDays > 365) err('BAD_INTEGER', 'notice_days');

    const rawBasis = get('notice_basis').toLowerCase();
    const noticeBasis = rawBasis === '' ? 'calendar' : rawBasis === 'calendar' || rawBasis === 'business' ? rawBasis : null;
    if (noticeBasis === null) err('BAD_VALUE', 'notice_basis');

    // licence_model is read before the seat columns, but its error keeps its place in the table's order (PRD 11.1).
    const rawLicence = get('licence_model').toLowerCase();
    const licenceModel = rawLicence === 'per_seat' || rawLicence === 'flat' ? rawLicence : null;

    let seats: Seats | null = null;
    if (licenceModel === 'per_seat') {
      const nums: (number | null)[] = [];
      for (const c of ['seats_purchased', 'seats_assigned', 'seats_active']) {
        const v = get(c);
        const n = DIGITS.test(v) ? Number(v) : null;
        if (v === '') err('MISSING_FIELD', c);
        else if (n === null || n > 1_000_000) err('BAD_INTEGER', c);
        nums.push(v !== '' && n !== null && n <= 1_000_000 ? n : null);
      }
      const [p, a, act] = nums;
      if (p != null && a != null && act != null) seats = { purchased: p, assigned: a, active: act };
    }

    const rawCost = get('annual_cost');
    const parsedCost = rawCost === '' ? null : parseMoney(rawCost);
    const annualCostCents = parsedCost !== null && parsedCost > MAX_CENTS ? null : parsedCost; // D-082: what the store can hold
    if (rawCost === '') err('MISSING_FIELD', 'annual_cost');
    else if (annualCostCents === null) err('BAD_MONEY', 'annual_cost');

    if (rawLicence === '') err('MISSING_FIELD', 'licence_model');
    else if (licenceModel === null) err('BAD_VALUE', 'licence_model');

    const autoRenew = parseBool(get('auto_renew'));
    if (autoRenew === null) err('BAD_VALUE', 'auto_renew');

    if (seats && !(seats.purchased >= seats.assigned && seats.assigned >= seats.active)) err('SEATS_INCONSISTENT', null);

    if (vendor !== '' && product !== '') {
      const key = dupKey(vendor, product);
      const first = seenKeys.get(key);
      const storedId = storedKeys.get(key);
      if (storedId !== undefined) err('DUPLICATE_TOOL', null, { toolId: storedId });
      else if (first !== undefined) err('DUPLICATE_TOOL', null, { ofLine: first });
      else seenKeys.set(key, rec.line);
    }

    const ok = errors.length === 0;
    rows.push({
      line: rec.line,
      status: ok ? 'ok' : 'error',
      tool: ok
        ? {
            vendor,
            product,
            capabilities,
            ownerId,
            renewalDate: renewalDate!,
            noticeDays: noticeDays!,
            noticeBasis: noticeBasis!,
            seats: licenceModel === 'per_seat' ? seats : null,
            annualCostCents: annualCostCents!,
            licenceModel: licenceModel!,
            autoRenew: autoRenew!,
          }
        : null,
      errors,
      warnings,
    });
  }
  const okCount = rows.filter((r) => r.status === 'ok').length;
  const withErrors = rows.length - okCount;
  return {
    fileErrors,
    fileWarnings,
    rows,
    summary: { dataRows: rows.length, ok: okCount, withErrors, warnings: rows.reduce((s, r) => s + r.warnings.length, 0), commitAllowed: rows.length > 0 && withErrors === 0 },
  };
}
