import { describe, expect, it } from 'vitest';
import { compileConfig, compileTaxonomy, validateTool, type Tool } from '../../src/lib/stack';
import { cfg, raw, ref } from './helpers';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('configuration', () => {
  it('the illustrative configuration compiles, including webinars whose name equals its id (D-019)', () => {
    expect(cfg.taxonomy.capabilities).toHaveLength(12);
    expect(cfg.taxonomy.lookup.get('webinars')).toBe('webinars');
  });
  it('refuses a string that names two capabilities', () => {
    const t = clone(raw.taxonomy) as { capabilities: { id: string; aliases: string[] }[] };
    t.capabilities.find((c) => c.id === 'cms')!.aliases.push('Email');
    expect(() => compileTaxonomy(t)).toThrow(/TAXONOMY_INVALID/);
  });
  it('refuses a duplicate or malformed id', () => {
    const t = clone(raw.taxonomy) as { capabilities: { id: string }[] };
    t.capabilities[1]!.id = t.capabilities[0]!.id;
    expect(() => compileTaxonomy(t)).toThrow(/TAXONOMY_INVALID/);
    t.capabilities[1]!.id = 'Bad Id';
    expect(() => compileTaxonomy(t)).toThrow(/TAXONOMY_INVALID/);
  });
  it('refuses minSeats 0 (no division by zero), a threshold over 10000 and an unknown keyword capability', () => {
    expect(() => compileConfig({ ...raw, shelfware: { minSeats: 0, unassignedThresholdBps: 2000, inactiveThresholdBps: 3000 } })).toThrow(/SHELFWARE_RULES_INVALID/);
    expect(() => compileConfig({ ...raw, shelfware: { minSeats: 5, unassignedThresholdBps: 10001, inactiveThresholdBps: 3000 } })).toThrow(/SHELFWARE_RULES_INVALID/);
    expect(() => compileConfig({ ...raw, keywords: { rules: [{ phrases: ['x'], capability: 'podcasting' }] } })).toThrow(/KEYWORDS_INVALID/);
    expect(() => compileConfig({ ...raw, renewal: { riskWindowBusinessDays: -1, calendarHorizonDays: 180 } })).toThrow(/RENEWAL_RULES_INVALID/);
  });
});

describe('tool validation (PRD 4.2), first failing code', () => {
  const base = ref.tools.find((t) => t.id === 'mailorra')!;
  const v = (patch: Partial<Tool>) => validateTool({ ...base, ...patch }, cfg.taxonomy);
  it('accepts every reference tool', () => {
    for (const t of ref.tools) expect(validateTool(t, cfg.taxonomy)).toBeNull();
  });
  it('reaches each code', () => {
    expect(v({ capabilities: ['podcasting'] })).toBe('CAPABILITY_UNKNOWN');
    expect(v({ capabilities: [] })).toBe('CAPABILITY_UNKNOWN');
    expect(v({ seats: null })).toBe('SEATS_REQUIRED');
    expect(v({ seats: { purchased: 5, assigned: 6, active: 1 } })).toBe('SEATS_INCONSISTENT');
    expect(v({ contract: { ...base.contract, noticeDays: 0 } })).toBe('NOTICE_OUT_OF_RANGE');
    expect(v({ contract: { ...base.contract, annualCostCents: -1 } })).toBe('MONEY_INVALID');
    expect(v({ contract: { ...base.contract, annualCostCents: 10.5 } })).toBe('MONEY_INVALID');
    expect(v({ contract: { ...base.contract, renewalDate: '2027-02-30' } })).toBe('DATE_INVALID');
  });
});
