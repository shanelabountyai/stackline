import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compare } from '../../scripts/stack/cases';

// Review 2026-12-15, item 12 (D-083). Two guards made stricter, beside the tests they back up (golden.test.ts,
// structure.test.ts), which are unchanged.

describe('golden runner comparison', () => {
  it('a case that states no expected value is a difference, not a match', () => {
    expect(compare({}, { status: 'ok' })).toEqual(['the case states no expected value']);
  });
  it('an expected null does not match a key the result does not have', () => {
    expect(compare({ businessDaysLeft: null }, { status: 'ok' })).toHaveLength(1);
    expect(compare({ businessDaysLeft: null }, { businessDaysLeft: null })).toEqual([]);
  });
  it('still reports a changed value', () => {
    expect(compare({ a: 1 }, { a: 2 })).toEqual(['a: expected 1, got 2']);
  });
});

// Rule 3 (nothing derived is stored) by allow-list: the name scan in structure.test.ts only knows the words it lists,
// so a column such as idleCostCents or noticeBy would pass it. Here any field added to a stack model fails until it is
// listed, which is the moment to ask whether it is a fact or a derived value.
const FIELDS: Record<string, string[]> = {
  StackPerson: ['id', 'orgId', 'org', 'name', 'email', 'active', 'owns'],
  StackTool: ['id', 'orgId', 'org', 'slug', 'vendor', 'product', 'retired', 'capabilities', 'ownerId', 'owner', 'licenceModel', 'seatsPurchased', 'seatsAssigned', 'seatsActive', 'renewalDate', 'noticeDays', 'noticeBasis', 'autoRenew', 'annualCostCents', 'createdAt', 'integrationsOut', 'integrationsIn', 'decisions'],
  StackIntegration: ['id', 'orgId', 'fromToolId', 'from', 'toToolId', 'to', 'label'],
  StackDecision: ['id', 'orgId', 'org', 'seq', 'toolId', 'tool', 'renewalDate', 'kind', 'reason', 'actorPersonId', 'actorUserId', 'actorRole', 'at', 'supersedes', 'recordedAt'],
  StackImportBatch: ['id', 'orgId', 'org', 'sha256', 'rowCount', 'actorUserId', 'committedAt'],
  StackConfigVersion: ['id', 'orgId', 'org', 'kind', 'version', 'doc', 'sha256', 'createdById', 'createdAt'],
};

describe('stack schema fields (rule 3, by allow-list)', () => {
  const schema = readFileSync('prisma/schema/stack.prisma', 'utf8');
  const models = Object.fromEntries(
    [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name = '', body = '']) => [
      name,
      body.split('\n').map((l) => /^\s*(\w+)\s+\S/.exec(l)?.[1]).filter((f): f is string => !!f && !f.startsWith('@@')),
    ]),
  );
  it('every stack model holds exactly the listed fields', () => expect(models).toEqual(FIELDS));
});
