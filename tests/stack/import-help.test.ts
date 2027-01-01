import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLUMN_HELP, IMPORT_CODE_TEXT, IMPORT_SAMPLE_PATH, importCodeText } from '../../src/app/stack/import-help';
import { OPTIONAL_COLUMNS, REQUIRED_COLUMNS, previewImport } from '../../src/lib/stack';
import goldenImport from '../../fixtures/golden/import.json';
import { cfg, ref } from './helpers';

// Review 2026-12-15, item 11 (D-093): the import page's help says what the importer does. Every value the help gives
// as accepted previews with no issue in its column, and every value it gives as refused previews with an error there.

const COLUMNS = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS];
const BASE: Record<string, string> = {
  vendor: 'Vendor A', product: 'Product B', capabilities: 'cms', owner_email: 'ana.ruiz@example.com', renewal_date: '2027-06-01',
  notice_days: '30', notice_basis: 'calendar', seats_purchased: '25', seats_assigned: '24', seats_active: '20', annual_cost: '100',
  licence_model: 'per_seat', auto_renew: 'yes',
};
const q = (v: string) => `"${v.replaceAll('"', '""')}"`;
function issuesWith(columns: readonly string[], value: string) {
  const row = { ...BASE, ...Object.fromEntries(columns.map((c) => [c, value])) };
  const csv = `${COLUMNS.join(',')}\n${COLUMNS.map((c) => q(row[c]!)).join(',')}\n`;
  const p = previewImport(csv, cfg.taxonomy, ref.people);
  expect(p.fileErrors).toEqual([]);
  const r = p.rows[0]!;
  return { errors: r.errors.filter((e) => e.column === null || columns.includes(e.column)), warnings: r.warnings.filter((w) => w.column !== null && columns.includes(w.column)) };
}

describe('the import page’s help (D-093)', () => {
  it('covers every import column once, and marks the required ones as required', () => {
    const listed = COLUMN_HELP.flatMap((h) => h.columns);
    expect([...listed].sort()).toEqual([...COLUMNS].sort());
    for (const h of COLUMN_HELP) for (const c of h.columns) expect((REQUIRED_COLUMNS as readonly string[]).includes(c), c).toBe(h.required);
  });

  it('every value it gives as accepted previews with no error or warning in that column', () => {
    for (const h of COLUMN_HELP) for (const v of h.accepts) expect(issuesWith(h.columns, v), `${h.columns.join('/')}: ${v}`).toEqual({ errors: [], warnings: [] });
  });

  it('every value it gives as refused previews with an error in that column', () => {
    for (const h of COLUMN_HELP) for (const v of h.refuses) expect(issuesWith(h.columns, v).errors.length, `${h.columns.join('/')}: ${v}`).toBeGreaterThan(0);
  });

  it('says a value holding a comma needs double quotes: its own cost example, typed bare, is a BAD_ROW_SHAPE row (D-096)', () => {
    const row = (cost: string) => previewImport(`${COLUMNS.join(',')}\n${COLUMNS.map((c) => (c === 'annual_cost' ? cost : BASE[c]!)).join(',')}\n`, cfg.taxonomy, ref.people).rows[0]!;
    expect(row('$48,000.00').errors.map((e) => e.code)).toEqual(['BAD_ROW_SHAPE']);
    expect(row('"$48,000.00"').errors).toEqual([]);
    expect(COLUMN_HELP.find((h) => h.columns.includes('annual_cost'))!.accepted).toContain('in double quotes');
    expect(IMPORT_CODE_TEXT.BAD_ROW_SHAPE).toContain('in double quotes');
  });

  it('says what an inactive owner does: kept as the owner, with a warning (D-096)', () => {
    const inactive = ref.people.map((p) => (p.email === 'ana.ruiz@example.com' ? { ...p, active: false } : p));
    const row = previewImport(`${COLUMNS.join(',')}\n${COLUMNS.map((c) => BASE[c]!).join(',')}\n`, cfg.taxonomy, inactive).rows[0]!;
    expect(row.warnings.map((w) => w.code)).toEqual(['OWNER_INACTIVE']);
    expect(row.tool!.ownerId).not.toBeNull();
    expect(COLUMN_HELP.find((h) => h.columns.includes('owner_email'))!.accepted).toContain('inactive');
  });

  it('has one sentence for exactly the codes the importer can give', () => {
    const src = readFileSync('src/lib/stack/importer.ts', 'utf8');
    const codes = new Set([...src.matchAll(/'([A-Z]+(?:_[A-Z]+)+)'/g)].map((m) => m[1]!));
    expect([...codes].sort()).toEqual(Object.keys(IMPORT_CODE_TEXT).sort());
    expect(importCodeText('BAD_VALUE')).toBe(IMPORT_CODE_TEXT.BAD_VALUE);
    expect(importCodeText('SOME_NEW_CODE')).toBe('SOME NEW CODE');
  });

  it('the downloadable sample is the PRD 11.2 file byte for byte: invented vendors, example.com addresses only', () => {
    const file = readFileSync(`public${IMPORT_SAMPLE_PATH}`, 'utf8');
    expect(file).toBe(goldenImport.file);
    const emails = [...file.matchAll(/[\w.+-]+@[\w.-]+/g)].map((m) => m[0]);
    expect(emails.length).toBeGreaterThan(0);
    for (const e of emails) expect(e.toLowerCase().endsWith('@example.com'), e).toBe(true);
  });
});
