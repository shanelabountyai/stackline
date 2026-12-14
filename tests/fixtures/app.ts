import { dbSystem as db } from '@/core/db/system';

// CLONE-OWNED. The INV-01..04 harness seeds these rows in both fixture orgs, so it can drive
// actions whose inputs use ref('<model>') for the clone's own tables. Return { model: id } for
// one row of each model, owned by `org.orgId`. INV-29 (RLS enforce) calls it too, so every org-owned clone table has rows to scope.
// stackline: one row in each of its six tables. Fixed ids: the harness re-seeds before every call and reuses the ids it
// read on the first seed.
export async function seedApp(org: { orgId: string; userId: string }, key: 'a' | 'b'): Promise<Record<string, string>> {
  const { orgId, userId } = org;
  const id = (n: number) => `00000000-0000-4000-8000-0000000${key}${String(n).padStart(4, '0')}`;
  const renewalDate = new Date('2027-06-01T00:00:00Z');
  const person = await db.stackPerson.create({ data: { id: id(1), orgId, name: `Fixture ${key}`, email: `fixture-${key}@example.com` } });
  const contract = { renewalDate, noticeDays: 30, noticeBasis: 'calendar', autoRenew: true, annualCostCents: 100_000, licenceModel: 'flat' };
  const tool = await db.stackTool.create({ data: { id: id(2), orgId, slug: 'mailorra', vendor: 'Mailorra', product: 'Campaigns', capabilities: ['email-campaigns'], ownerId: person.id, ...contract } });
  const other = await db.stackTool.create({ data: { id: id(3), orgId, slug: 'brimlark', vendor: 'Brimlark', product: 'Automate', capabilities: ['marketing-automation'], ...contract } });
  await db.stackIntegration.create({ data: { id: id(4), orgId, fromToolId: tool.id, toToolId: other.id, label: 'sync' } });
  await db.stackDecision.create({
    data: { id: id(5), orgId, seq: 1, toolId: tool.id, renewalDate, kind: 'keep', reason: 'Fixture decision', actorUserId: userId, actorRole: 'owner', at: new Date('2027-01-04T00:00:00Z') },
  });
  await db.stackImportBatch.create({ data: { id: id(6), orgId, sha256: '0'.repeat(64), rowCount: 2, actorUserId: userId } });
  await db.stackConfigVersion.create({
    data: { id: id(7), orgId, kind: 'renewal', version: 1, doc: { riskWindowBusinessDays: 20, calendarHorizonDays: 180 }, sha256: '0'.repeat(64), createdById: userId },
  });
  return { stackPerson: person.id, stackTool: tool.id };
}

// CLONE-OWNED. The clone's models with no orgId column, i.e. outside tenancy and RLS on purpose (INV-42, v1.7.0). Name
// each one with a comment saying why; a model without orgId that is not here (or in core's list) fails INV-42.
export const GLOBAL_MODELS: readonly string[] = [];
