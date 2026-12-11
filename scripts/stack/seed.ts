import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { db } from '@/core/db'; // importing it is what refuses a cloud database (INV-18, INV-27), as seed-demo.ts does
import { withOrg } from '@/core/db/rls';
import type { Prisma } from '@/generated/prisma/client';
import { loadRawConfig, loadReference } from './cases';
import { DEMO_AS_OF } from './demo-constants';
import { seedDemo } from '../seed-demo';

// The stackline demo seed (PHASE-4-PLAN step 4.2). Runs the template's demo seed first (idempotent; the only script that
// sets `isDemo`), then stores the PRD 4.3 reference inventory in its first demo org, Acme Studio (D-068), with "now"
// pinned by the calendar document's asOf (D-069). The assist stays off (D-070) and no decision is seeded (D-072).
// Idempotent: people and tools are upserted by their unique keys, integrations are matched before they are created, and a
// calendar version is added only when the current one does not already pin DEMO_AS_OF. Everything is invented (CLAUDE.md
// honesty rule 3); `stack:demo-numbers` prints what the dashboard will show.

export const DEMO_ORG = 'acme';
/** Reference people who sign in: their person rows take a template demo user's email, so the decision form finds them. */
export const DEMO_EMAIL: Readonly<Record<string, string>> = { 'p-ana': 'admin@acme.demo.test', 'p-ben': 'member@acme.demo.test' };

const toDb = (civil: string) => new Date(`${civil}T00:00:00Z`); // as src/app/stack/store.ts stores a civil date
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export async function seedStack(): Promise<string[]> {
  const printed = await seedDemo();
  const ref = loadReference();
  const raw = loadRawConfig();
  // One org, so no system client (INV-32, D-074): Org and User carry no RLS (requireOrg reads Org the same way), and every stack row
  // is written inside withOrg, as the app writes them.
  const org = await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG }, select: { id: true, name: true } });
  const orgId = org.id;
  const owner = await db.user.findUniqueOrThrow({ where: { email: 'owner@acme.demo.test' }, select: { id: true } });
  const stack = await withOrg({ orgId }, async (sys) => {

    const person = new Map<string, string>(); // fixture id → row id
    for (const p of ref.people) {
      const email = (DEMO_EMAIL[p.id] ?? p.email).toLowerCase();
      const row = await sys.stackPerson.upsert({
        where: { orgId_email: { orgId, email } },
        create: { orgId, email, name: p.name, active: p.active },
        update: { name: p.name, active: p.active },
      });
      person.set(p.id, row.id);
    }

    const tool = new Map<string, string>(); // fixture id (slug) → row id
    for (const t of ref.tools) {
      const facts = {
        vendor: t.vendor,
        product: t.product,
        retired: t.status === 'retired',
        capabilities: [...t.capabilities].sort(),
        ownerId: t.ownerId ? person.get(t.ownerId)! : null,
        licenceModel: t.licenceModel,
        seatsPurchased: t.seats?.purchased ?? null,
        seatsAssigned: t.seats?.assigned ?? null,
        seatsActive: t.seats?.active ?? null,
        renewalDate: toDb(t.contract.renewalDate),
        noticeDays: t.contract.noticeDays,
        noticeBasis: t.contract.noticeBasis,
        autoRenew: t.contract.autoRenew,
        annualCostCents: t.contract.annualCostCents,
      };
      const row = await sys.stackTool.upsert({
        where: { orgId_slug: { orgId, slug: t.id } },
        create: { orgId, slug: t.id, ...facts },
        update: facts,
      });
      tool.set(t.id, row.id);
    }

    for (const i of ref.integrations) {
      const data = { orgId, fromToolId: tool.get(i.from)!, toToolId: tool.get(i.to)!, label: i.label };
      if (!(await sys.stackIntegration.findFirst({ where: data, select: { id: true } }))) await sys.stackIntegration.create({ data });
    }

    // Configuration versions are append-only (D-051): add one only when the current calendar does not pin DEMO_AS_OF.
    const current = await sys.stackConfigVersion.findFirst({ where: { orgId, kind: 'calendar' }, orderBy: { version: 'desc' } });
    const doc = (current?.doc ?? raw.calendar) as unknown as Record<string, unknown>;
    if (doc.asOf !== DEMO_AS_OF) {
      const next = { ...doc, asOf: DEMO_AS_OF };
      await sys.stackConfigVersion.create({
        data: { orgId, kind: 'calendar', version: (current?.version ?? 0) + 1, doc: next as Prisma.InputJsonValue, sha256: sha256(JSON.stringify(next)), createdById: owner.id },
      });
    }
    return `stack demo in ${org.name} (/o/${DEMO_ORG}/stack): ${ref.people.length} people, ${ref.tools.length} tools, ${ref.integrations.length} integrations, now pinned to ${DEMO_AS_OF}`;
  });
  return [...printed, stack];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lines = await seedStack();
  console.log(`Seeded. Sign in at /demo (DEMO_MODE=1):\n  ${lines.join('\n  ')}`);
  console.log('Figures the dashboard shows before any decision: npm run stack:demo-numbers');
  await db.$disconnect();
}
