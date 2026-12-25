import { describe, expect, it } from 'vitest';
import { MAX_NAME_LENGTH, previewImport, toolNameIssue } from '../../src/lib/stack';
import { cfg, ref } from './helpers';

// Review 2026-12-15, item 6, the part D-082 left open (D-091): a tool edit applies the import's vendor and product
// rules (PRD 11.1 and D-044). No new code: the import's own MISSING_FIELD, BAD_VALUE and DUPLICATE_TOOL are reused.
const tool = (id: string, vendor: string, product: string, status: 'active' | 'retired' = 'active') => ({ id, vendor, product, status });
const stored = ref.tools.map((t) => tool(t.id, t.vendor, t.product, t.status));

describe('the import’s vendor and product rules, for an edit (D-091)', () => {
  it('uses the import’s limit of 80 characters', () => {
    expect(MAX_NAME_LENGTH).toBe(80);
    const head = 'vendor,product,capabilities,owner_email,renewal_date,notice_days,annual_cost,licence_model';
    const row = (v: string) => `${head}\n${v},P,cms,,2027-07-01,30,100,flat\n`;
    expect(previewImport(row('x'.repeat(80)), cfg.taxonomy, []).rows[0]!.errors).toEqual([]);
    expect(previewImport(row('x'.repeat(81)), cfg.taxonomy, []).rows[0]!.errors).toEqual([{ code: 'BAD_VALUE', column: 'vendor' }]);
  });

  it('accepts a tool keeping its own name, and names up to 80 characters', () => {
    expect(toolNameIssue(tool('tallyfen', 'Tallyfen', 'Insights'), stored)).toBeNull();
    expect(toolNameIssue(tool('tallyfen', 'v'.repeat(80), 'p'.repeat(80)), stored)).toBeNull();
  });

  it('refuses an empty or over-long vendor or product, vendor first, as the import orders them', () => {
    expect(toolNameIssue(tool('tallyfen', '', 'Insights'), stored)).toEqual({ code: 'MISSING_FIELD', column: 'vendor' });
    expect(toolNameIssue(tool('tallyfen', 'Tallyfen', '  '), stored)).toEqual({ code: 'MISSING_FIELD', column: 'product' });
    expect(toolNameIssue(tool('tallyfen', 'v'.repeat(81), 'Insights'), stored)).toEqual({ code: 'BAD_VALUE', column: 'vendor' });
    expect(toolNameIssue(tool('tallyfen', 'Tallyfen', 'p'.repeat(200)), stored)).toEqual({ code: 'BAD_VALUE', column: 'product' });
  });

  it('refuses the vendor and product of another active tool, compared as the import compares them', () => {
    expect(toolNameIssue(tool('tallyfen', ' sendquill ', 'MAIL'), stored)).toEqual({ code: 'DUPLICATE_TOOL', column: null, toolId: 'sendquill' });
  });

  it('a retired tool takes part in no duplicate check, on either side (PRD 4.3)', () => {
    expect(toolNameIssue(tool('tallyfen', 'Ferrowick', 'DAM'), stored)).toBeNull(); // ferrowick is retired
    expect(toolNameIssue(tool('tallyfen', 'Sendquill', 'Mail', 'retired'), stored)).toBeNull();
  });
});
