import { describe, expect, it } from 'vitest';
import { formatMoney, parseCsv, parseImportDate, parseMoney, previewImport, slugFor } from '../../src/lib/stack';
import { cfg, ref } from './helpers';

const HEADER = 'vendor,product,capabilities,owner_email,renewal_date,notice_days,annual_cost,licence_model';
const preview = (text: string) => previewImport(text, cfg.taxonomy, ref.people);

describe('CSV reading', () => {
  it('handles quoted commas, doubled quotes, CRLF and a quoted newline, numbering records by their first line', () => {
    const r = parseCsv('a,b\r\n"x, y","say ""hi"""\r\n"two\nlines",z\n');
    expect(r).toEqual({ ok: true, records: [{ line: 1, fields: ['a', 'b'] }, { line: 2, fields: ['x, y', 'say "hi"'] }, { line: 3, fields: ['two\nlines', 'z'] }] });
  });
  it('reports an unterminated quote with the line it opened on', () => {
    expect(parseCsv('a,b\n1,"open\n2,3\n')).toEqual({ ok: false, line: 2 });
  });
  it('a lone CR ends a line, and a quote after leading spaces opens a quoted field', () => {
    expect(parseCsv('a,b\r1,  "x, y"\r')).toEqual({ ok: true, records: [{ line: 1, fields: ['a', 'b'] }, { line: 2, fields: ['1', 'x, y'] }] });
  });
  it('a file without a trailing newline keeps its last record; a byte-order mark is dropped', () => {
    expect(parseCsv('﻿a\nb')).toEqual({ ok: true, records: [{ line: 1, fields: ['a'] }, { line: 2, fields: ['b'] }] });
  });
});

describe('import preview', () => {
  it('file errors stop everything: malformed, missing and duplicate columns', () => {
    expect(preview('vendor,"x\n').fileErrors).toEqual([{ code: 'CSV_MALFORMED', line: 1 }]);
    const d = preview(`${HEADER},Vendor\n`);
    expect(d.fileErrors).toEqual([{ code: 'DUPLICATE_COLUMN', columns: ['vendor'] }]);
    expect(preview('').fileErrors[0]!.code).toBe('MISSING_COLUMN');
  });
  it('an unknown column is a file warning; a row of only commas is skipped; a short row is BAD_ROW_SHAPE', () => {
    const p = preview(`${HEADER},colour\n,,,,,,,,\nA,B,cms,,2027-07-01,30,100,flat,blue\nA2,B2,cms\n`);
    expect(p.fileWarnings).toEqual([{ code: 'UNKNOWN_COLUMN', columns: ['colour'] }]);
    expect(p.rows.map((r) => [r.line, r.status])).toEqual([[3, 'ok'], [4, 'error']]);
    expect(p.rows[1]!.errors).toEqual([{ code: 'BAD_ROW_SHAPE', column: null }]);
    expect(p.summary.commitAllowed).toBe(false);
  });
  it('absent optional columns read as blank: per_seat then needs seats, and the owner is missing', () => {
    const p = preview(`${HEADER}\nA,B,cms,nobody@example.com,2027-07-01,30,100,per_seat\n`);
    expect(p.rows[0]!.errors.map((e) => `${e.code} ${e.column}`)).toEqual(['MISSING_FIELD seats_purchased', 'MISSING_FIELD seats_assigned', 'MISSING_FIELD seats_active']);
    expect(p.rows[0]!.warnings).toEqual([{ code: 'OWNER_UNKNOWN', column: 'owner_email' }]);
  });
  it('a bad licence model is reported in table order, and seats are then not checked', () => {
    const p = preview(`${HEADER},notice_basis,auto_renew\nA,B,cms,,2027-07-01,0,x,seatwise,weekly,maybe\n`);
    expect(p.rows[0]!.errors.map((e) => `${e.code} ${e.column}`)).toEqual([
      'BAD_INTEGER notice_days', 'BAD_VALUE notice_basis', 'BAD_MONEY annual_cost', 'BAD_VALUE licence_model', 'BAD_VALUE auto_renew',
    ]);
  });
  it('a vendor over 80 characters is BAD_VALUE; a duplicate names the first earlier line', () => {
    const long = 'V'.repeat(81);
    const p = preview(`${HEADER}\n${long},B,cms,,2027-07-01,30,100,flat\nA,B,cms,,2027-07-01,30,100,flat\n a ,  b ,cms,,2027-07-01,30,100,flat\nA,B,cms,,2027-07-01,30,100,flat\n`);
    expect(p.rows[0]!.errors).toEqual([{ code: 'BAD_VALUE', column: 'vendor' }]);
    expect(p.rows[2]!.errors).toEqual([{ code: 'DUPLICATE_TOOL', column: null, ofLine: 3 }]);
    expect(p.rows[3]!.errors).toEqual([{ code: 'DUPLICATE_TOOL', column: null, ofLine: 3 }]);
  });
  it('a clean file allows the commit and writes nothing', () => {
    const text = `${HEADER}\nA,B,Email; email; newsletters,ANA.RUIZ@example.com,12/31/2099,365,"$1,234,567.8",FLAT\n`;
    const p = preview(text);
    expect(p.summary).toEqual({ dataRows: 1, ok: 1, withErrors: 0, warnings: 0, commitAllowed: true });
    expect(p.rows[0]!.tool).toMatchObject({ capabilities: ['email-campaigns'], ownerId: 'p-ana', renewalDate: '2099-12-31', noticeDays: 365, annualCostCents: 123456780, licenceModel: 'flat' });
  });
});

describe('dates and money at the import edge', () => {
  it('accepts ISO and US M/D/YYYY in 2000 to 2099 only', () => {
    expect(parseImportDate('2027-04-01')).toBe('2027-04-01');
    expect(parseImportDate('4/1/2027')).toBe('2027-04-01');
    expect(parseImportDate('04/01/2027')).toBe('2027-04-01');
    for (const bad of ['1/4/27', '2027/04/01', '2/29/2027', '1999-12-31', '2100-01-01', '13/1/2027', '01-04-2027']) expect(parseImportDate(bad)).toBeNull();
  });
  it('parses money to cents and refuses the rest', () => {
    expect(parseMoney('$48,000.00')).toBe(4800000);
    expect(parseMoney('9,000.5')).toBe(900050);
    expect(parseMoney('0')).toBe(0);
    expect(parseMoney('.5')).toBeNull();
    for (const bad of ['9.000,50', '12.345', '1,23', '-5', 'USD 10', '$', '1,0000', '']) expect(parseMoney(bad)).toBeNull();
  });
  it('formats cents', () => {
    expect(formatMoney(0)).toBe('$0.00');
    expect(formatMoney(5)).toBe('$0.05');
    expect(formatMoney(1800000)).toBe('$18,000.00');
    expect(formatMoney(100000000)).toBe('$1,000,000.00');
    expect(() => formatMoney(-1)).toThrow();
  });
});

describe('Phase 2: stored tools and new tool ids', () => {
  const row = (vendor: string, product: string) => `${HEADER}\n${vendor},${product},email,,2027-06-01,30,100,flat\n`;
  const stored = [
    { id: 'mailorra-campaigns', vendor: 'Mailorra', product: 'Campaigns', status: 'active' as const },
    { id: 'oldco-mail', vendor: 'Oldco', product: 'Mail', status: 'retired' as const },
  ];
  it('a row naming a stored active tool is DUPLICATE_TOOL with its id, and blocks the commit (D-044)', () => {
    const p = previewImport(row(' mailorra ', 'CAMPAIGNS'), cfg.taxonomy, ref.people, stored);
    expect(p.rows[0]!.errors).toEqual([{ code: 'DUPLICATE_TOOL', column: null, toolId: 'mailorra-campaigns' }]);
    expect(p.summary.commitAllowed).toBe(false);
  });
  it('a retired stored tool does not block, and no stored tools is the Phase 1 behaviour', () => {
    expect(previewImport(row('Oldco', 'Mail'), cfg.taxonomy, ref.people, stored).summary.commitAllowed).toBe(true);
    expect(previewImport(row('Mailorra', 'Campaigns'), cfg.taxonomy, ref.people).summary.commitAllowed).toBe(true);
  });
  it('slugFor: lower-case slug, -2 and -3 on a clash, never empty (D-045)', () => {
    expect(slugFor('Mailorra', ' Campaigns ', new Set())).toBe('mailorra-campaigns');
    expect(slugFor('Mailorra', 'Campaigns', new Set(['mailorra-campaigns']))).toBe('mailorra-campaigns-2');
    expect(slugFor('Mailorra', 'Campaigns', new Set(['mailorra-campaigns', 'mailorra-campaigns-2']))).toBe('mailorra-campaigns-3');
    expect(slugFor('Ünï', '!!', new Set())).toBe('n');
    expect(slugFor('', '—', new Set())).toBe('tool');
  });
});
