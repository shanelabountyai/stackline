import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { BrowserContext } from '@playwright/test';
import pg from 'pg';

// A fresh org per call, holding the PRD 4.3 reference people (and, if asked, tools and integrations), with "now" pinned
// to 2027-03-01 by the calendar document's asOf (D-059). Written as SQL because Playwright's loader cannot import the
// app (F-08). Sessions are inserted directly: signing in is covered by login, demo and onboarding specs.
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL_SYSTEM ?? process.env.DATABASE_URL, max: 1, allowExitOnIdle: true }); // owner role (RLS enforce); shared by spec files, so never ended

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

async function insert(table: string, row: Record<string, unknown>) {
  const keys = Object.keys(row);
  await db.query(`INSERT INTO "${table}" (${keys.map((k) => `"${k}"`).join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(row));
}

export async function stackOrg(opts: { tools: boolean; assist?: boolean }) {
  const ref = json('fixtures/golden/reference.json');
  const orgId = randomUUID();
  const slug = `e2e-${randomBytes(5).toString('hex')}`;
  await insert('Org', { id: orgId, slug, name: 'E2E Stack', updatedAt: new Date() });

  const person = new Map<string, string>();
  for (const p of ref.people) {
    person.set(p.id, randomUUID());
    await insert('StackPerson', { id: person.get(p.id), orgId, name: p.name, email: p.email, active: p.active });
  }
  if (opts.tools) {
    const tool = new Map<string, string>();
    for (const t of ref.tools) {
      tool.set(t.id, randomUUID());
      await insert('StackTool', {
        id: tool.get(t.id), orgId, slug: t.id, vendor: t.vendor, product: t.product, retired: t.status === 'retired',
        capabilities: t.capabilities, ownerId: t.ownerId ? person.get(t.ownerId) : null, licenceModel: t.licenceModel,
        seatsPurchased: t.seats?.purchased ?? null, seatsAssigned: t.seats?.assigned ?? null, seatsActive: t.seats?.active ?? null,
        renewalDate: t.contract.renewalDate, noticeDays: t.contract.noticeDays, noticeBasis: t.contract.noticeBasis,
        autoRenew: t.contract.autoRenew, annualCostCents: t.contract.annualCostCents,
      });
    }
    for (const i of ref.integrations) {
      await insert('StackIntegration', { id: randomUUID(), orgId, fromToolId: tool.get(i.from), toToolId: tool.get(i.to), label: i.label });
    }
  }

  const owner = randomUUID(); // StackConfigVersion.createdById has no foreign key
  const config = async (kind: string, doc: unknown) => insert('StackConfigVersion', { id: randomUUID(), orgId, kind, version: 1, doc: JSON.stringify(doc), sha256: sha256(JSON.stringify(doc)), createdById: owner });
  await config('calendar', { ...json('config/stack/calendar.json'), asOf: '2027-03-01' });
  if (opts.assist) await config('keywords', { ...json('config/stack/assist-keywords.json'), assist: true });

  /** Signs `context` in as `email` with `role` in this org; owners and admins are TOTP-verified, as the guard needs. */
  async function signIn(context: BrowserContext, email: string, role: 'admin' | 'member') {
    const now = new Date();
    const { rows } = await db.query(
      `INSERT INTO "User" (id, email, "totpEnrolledAt", "updatedAt") VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET "totpEnrolledAt" = EXCLUDED."totpEnrolledAt" RETURNING id`,
      [randomUUID(), email, role === 'admin' ? now : null, now],
    );
    await db.query(`INSERT INTO "Membership" ("orgId", "userId", role, "updatedAt") VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`, [orgId, rows[0].id, role, now]);
    const token = randomBytes(32).toString('base64url');
    await insert('Session', { hash: sha256(token), userId: rows[0].id, authAt: now, mfaAt: role === 'admin' ? now : null, createdAt: now, expiresAt: new Date(now.getTime() + 3_600_000) });
    await context.clearCookies();
    await context.addCookies([{ name: '__Host-session', value: token, domain: 'localhost', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  }

  return { slug, base: `/o/${slug}/stack`, signIn };
}
