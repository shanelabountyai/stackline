import { spawnSync } from 'node:child_process';
import { beforeEach, describe, expect, it } from 'vitest';
import { loadStack } from '@/app/stack/store';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { orphans, overlap, renewalCalendar, renewalStatuses, scenario, shelfwareAll } from '@/lib/stack';
import { DEMO_AS_OF } from '../../scripts/stack/demo-constants';
import { DEMO_EMAIL, DEMO_ORG, seedStack } from '../../scripts/stack/seed';
import { resetAuthTables } from '../helpers/auth';

// PHASE-4-PLAN step 4.3, Phase 4 exit criterion 1: `npm run seed:stack` is idempotent and refuses a cloud database, and
// the seeded org, read through the store, gives the figures `npm run stack:demo-numbers` prints (D-073).

beforeEach(resetAuthTables);

const counts = async (orgId: string) => ({
  people: await db.stackPerson.count({ where: { orgId } }),
  tools: await db.stackTool.count({ where: { orgId } }),
  integrations: await db.stackIntegration.count({ where: { orgId } }),
  configVersions: await db.stackConfigVersion.count({ where: { orgId } }),
  decisions: await db.stackDecision.count({ where: { orgId } }),
  demoUsers: await db.user.count({ where: { isDemo: true } }),
});

describe('seed:stack', () => {
  it('stores the reference inventory in the demo org and adds nothing when run again', async () => {
    await seedStack();
    const { id: orgId } = await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG } });
    const first = await counts(orgId);
    expect(first).toEqual({ people: 4, tools: 8, integrations: 6, configVersions: 1, decisions: 0, demoUsers: 6 });
    await seedStack();
    expect(await counts(orgId)).toEqual(first);
    for (const email of Object.values(DEMO_EMAIL)) {
      expect(await db.stackPerson.count({ where: { orgId, email } })).toBe(1); // the decision form finds them (D-068)
    }
  });

  it('shows, before any decision, the figures stack:demo-numbers prints', async () => {
    await seedStack();
    const { id: orgId } = await db.org.findUniqueOrThrow({ where: { slug: DEMO_ORG } });
    const s = await loadStack(db as never, orgId, new Date('2030-01-01T00:00:00Z')); // the clock is ignored: asOf pins now
    expect(s.pinned).toBe(true);
    expect(s.now).toBe(DEMO_AS_OF);
    const { tools, people } = s.inventory;
    const ov = overlap(tools, s.cfg.taxonomy);
    expect([ov.findings.length, ov.distinctCostCents]).toEqual([3, 15_360_000]);
    const shelf = shelfwareAll(tools, s.cfg.shelfware).filter((r) => r.status === 'flagged');
    expect([shelf.length, shelf.reduce((sum, r) => sum + (r.idleCostCents ?? 0), 0)]).toEqual([3, 3_684_000]);
    const risk = renewalStatuses(tools, s.decisions, s.cfg, s.now).filter((r) => r.status === 'at_risk' || r.status === 'missed');
    expect(risk.map((r) => r.toolId)).toEqual(['sendquill']);
    expect(orphans(tools, people).map((o) => [o.toolId, o.code])).toEqual([['brimlark', 'owner_inactive'], ['pathwyre', 'no_owner']]);
    const cal = renewalCalendar(tools, s.decisions, s.cfg, s.now);
    expect([cal.horizonEnd, cal.totalCents, cal.months.map((m) => [m.month, m.totalCents])]).toEqual([
      '2027-08-28', 9_360_000, [['2027-04', 1_800_000], ['2027-05', 2_400_000], ['2027-06', 5_160_000]],
    ]);
    const sc = scenario(s.inventory, ['sendquill'], s.cfg, s.now).result!;
    expect([sc.annualRunRateCents, sc.avoidableCents, sc.lockedInCents, sc.broken.length, sc.capabilityGaps, sc.overlapsAfter]).toEqual([
      1_800_000, 1_800_000, 0, 1, [], ['forms-landing-pages', 'marketing-automation'],
    ]);
  });

  it('refuses a cloud database, as the template seed does', () => {
    const rest = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'VERCEL_ENV' && k !== 'ALLOW_CLOUD_DB')) as NodeJS.ProcessEnv;
    const r = spawnSync('npx', ['tsx', 'scripts/stack/seed.ts'], {
      encoding: 'utf8',
      env: { ...rest, DATABASE_URL: 'postgresql://u:p@ep-x.neon.tech/db', DIRECT_URL: 'postgresql://u:p@ep-x.neon.tech/db' },
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Refusing a cloud database/);
  });
});
