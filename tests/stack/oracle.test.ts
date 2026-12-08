import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { businessDaysLeft, noticeDeadline } from '../../src/lib/stack';
import { cfg } from './helpers';

type Case = { id: string; renewalDate: string; noticeDays: number; noticeBasis: 'calendar' | 'business'; now: string };
const cases = JSON.parse(readFileSync('fixtures/generated/cases.json', 'utf8')) as { seed: number; count: number; cases: Case[] };
const expected = JSON.parse(readFileSync('fixtures/generated/expected.json', 'utf8')) as { answers: { id: string; deadline: string; businessDaysLeft: number | null }[] };

describe(`oracle agreement (seed ${cases.seed}, ${cases.count} cases)`, () => {
  it('the engine gives the oracle answer for every generated case', () => {
    expect(cases.cases).toHaveLength(cases.count);
    const differ: string[] = [];
    cases.cases.forEach((c, i) => {
      const contract = { renewalDate: c.renewalDate, noticeDays: c.noticeDays, noticeBasis: c.noticeBasis, autoRenew: true, annualCostCents: 0 };
      const got = { id: c.id, deadline: noticeDeadline(contract, cfg.calendar), businessDaysLeft: businessDaysLeft(contract, cfg.calendar, c.now) };
      if (JSON.stringify(got) !== JSON.stringify(expected.answers[i])) differ.push(`${c.id}: engine ${JSON.stringify(got)} oracle ${JSON.stringify(expected.answers[i])}`);
    });
    console.log(`oracle agreement: ${cases.count - differ.length} of ${cases.count} agree (seed ${cases.seed})`);
    expect(differ).toEqual([]);
  });
});
