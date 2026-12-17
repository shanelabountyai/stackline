import { describe, expect, it } from 'vitest';
import { previewImport, renewalStatus, shelfware, validateTool, type Tool } from '../../src/lib/stack';
import { cfg, ref } from './helpers';

// Review 2026-12-15, item 6 (D-082): a value the store's INTEGER column or an engine cannot hold is refused with an
// existing code, at the same place every other value is checked. No rule, threshold or expected value changes.
const INT4_MAX = 2_147_483_647;
const HEADER = 'vendor,product,capabilities,owner_email,renewal_date,notice_days,annual_cost,licence_model';
const base = (): Tool => JSON.parse(JSON.stringify(ref.tools.find((t) => t.licenceModel === 'per_seat')!)) as Tool;

describe('bounds on what a tool may hold (D-082)', () => {
  it('validateTool refuses an annual cost above what a 32-bit integer column stores', () => {
    const t = base();
    t.contract.annualCostCents = INT4_MAX;
    expect(validateTool(t, cfg.taxonomy)).toBeNull();
    t.contract.annualCostCents = INT4_MAX + 1;
    expect(validateTool(t, cfg.taxonomy)).toBe('MONEY_INVALID');
  });

  it('validateTool refuses a seat count above the import limit of 1,000,000', () => {
    const t = base();
    t.seats = { purchased: 1_000_000, assigned: 10, active: 5 };
    expect(validateTool(t, cfg.taxonomy)).toBeNull();
    t.seats = { purchased: 1_000_001, assigned: 10, active: 5 };
    expect(validateTool(t, cfg.taxonomy)).toBe('SEATS_INCONSISTENT');
  });

  it('validateTool refuses a renewal date outside 2000 to 2099, as the import does', () => {
    const t = base();
    for (const d of ['2000-01-01', '2099-12-31']) {
      t.contract.renewalDate = d;
      expect(validateTool(t, cfg.taxonomy)).toBeNull();
    }
    for (const d of ['1999-12-31', '1970-01-10', '2100-01-01']) {
      t.contract.renewalDate = d;
      expect(validateTool(t, cfg.taxonomy)).toBe('DATE_INVALID');
    }
  });

  it('every tool validateTool accepts at the bounds can be read by the shelfware and renewal engines', () => {
    const t = base();
    t.contract.annualCostCents = INT4_MAX;
    t.seats = { purchased: 1_000_000, assigned: 1_000_000, active: 0 };
    t.contract.renewalDate = '2000-01-01';
    t.contract.noticeDays = 365;
    expect(validateTool(t, cfg.taxonomy)).toBeNull();
    for (const basis of ['calendar', 'business'] as const) {
      t.contract.noticeBasis = basis;
      expect(() => renewalStatus(t, [], cfg, '2027-03-01')).not.toThrow();
    }
    expect(() => shelfware(t, cfg.shelfware)).not.toThrow();
  });

  it('the import refuses an annual cost above the same bound with BAD_MONEY', () => {
    const at = previewImport(`${HEADER}\nA,B,cms,,2027-07-01,30,"$21,474,836.47",flat\n`, cfg.taxonomy, ref.people);
    expect(at.rows[0]!.status).toBe('ok');
    const over = previewImport(`${HEADER}\nA,B,cms,,2027-07-01,30,"$21,474,836.48",flat\n`, cfg.taxonomy, ref.people);
    expect(over.rows[0]!.errors).toEqual([{ code: 'BAD_MONEY', column: 'annual_cost' }]);
    expect(over.summary.commitAllowed).toBe(false);
  });
});
