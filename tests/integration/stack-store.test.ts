import { beforeEach, describe, expect, it } from 'vitest';
import { recordDecision } from '@/app/o/[org]/stack/actions';
import { assistModel, suggestionsFor } from '@/app/stack/assist';
import { civilDate, commitStackImport, decide, editStackTool, previewStackImport, saveConfigVersion, stackView } from '@/app/stack/store';
import type { OrgCtx } from '@/core/authz/guards';
import { dbSystem as db } from '@/core/db/system'; // fixtures run as the owner role (RLS enforce leg)
import { Refused } from '@/core/errors';
import type { Role } from '@/generated/prisma/enums';
import { canonical, compileConfig, currentDecision, orphanCode, orphans, overlap, renewalCalendar, scenario, type RawConfig } from '@/lib/stack';
import { loadReference } from '../../scripts/stack/cases';
import { discover } from '../invariants/harness';
import goldenCalendar from '../../fixtures/golden/calendar.json';
import goldenImport from '../../fixtures/golden/import.json';
import goldenOrphans from '../../fixtures/golden/orphans.json';
import goldenOverlap from '../../fixtures/golden/overlap.json';
import goldenScenario from '../../fixtures/golden/scenario.json';
import { resetAuthTables } from '../helpers/auth';
import { actAs, addMember, makeOrg } from '../helpers/org';

// PHASE-2-PLAN 2.7, Phase 2 exit criteria 2 to 5. The reference inventory (PRD 4.3) is stored, read back through the
// store, and run through the engines; every OV, OR, CAL and CS case must give what stack:eval gives, once row ids are
// mapped back to the fixture's names. Row ids are chosen to sort in the fixture's order, so sorted outputs agree.

beforeEach(resetAuthTables);

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ref = loadReference();
const at = (iso: string) => new Date(iso);
const NOW = at('2027-03-01T12:00:00Z');

/** Only the keys a golden case states, compared as canonical JSON (as scripts/stack/cases.ts does). */
const subset = (expected: Any, actual: Any) => Object.fromEntries(Object.keys(expected).map((k) => [k, JSON.parse(canonical(actual[k] ?? null))]));

async function setup(slug: string, k: number, opts: { tools: boolean }) {
  const org = await makeOrg(slug);
  const uid = (n: number) => `0000000${k}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const names = new Map<string, string>(); // row id → fixture id
  const person = new Map<string, string>(); // fixture id → row id
  for (const [n, p] of ref.people.entries()) {
    await db.stackPerson.create({ data: { id: uid(n + 1), orgId: org.id, name: p.name, email: p.email, active: p.active } });
    names.set(uid(n + 1), p.id);
    person.set(p.id, uid(n + 1));
  }
  const tool = new Map<string, string>(); // slug → row id
  if (opts.tools) {
    for (const [n, t] of ref.tools.entries()) {
      const row = await db.stackTool.create({
        data: {
          id: uid(100 + n),
          orgId: org.id,
          slug: t.id,
          vendor: t.vendor,
          product: t.product,
          retired: t.status === 'retired',
          capabilities: t.capabilities,
          ownerId: t.ownerId ? person.get(t.ownerId)! : null,
          licenceModel: t.licenceModel,
          seatsPurchased: t.seats?.purchased ?? null,
          seatsAssigned: t.seats?.assigned ?? null,
          seatsActive: t.seats?.active ?? null,
          renewalDate: at(`${t.contract.renewalDate}T00:00:00Z`),
          noticeDays: t.contract.noticeDays,
          noticeBasis: t.contract.noticeBasis,
          autoRenew: t.contract.autoRenew,
          annualCostCents: t.contract.annualCostCents,
        },
      });
      tool.set(t.id, row.id);
    }
    for (const [n, i] of ref.integrations.entries()) {
      await db.stackIntegration.create({ data: { id: uid(200 + n), orgId: org.id, fromToolId: tool.get(i.from)!, toToolId: tool.get(i.to)!, label: i.label } });
      names.set(uid(200 + n), i.id);
    }
  }
  const member = async (role: Role, email: string): Promise<OrgCtx> => actAs((await addMember(org.id, role, email)).id, slug);
  const named = (v: unknown): Any => {
    let s = canonical(v);
    for (const [id, name] of names) s = s.replaceAll(`"${id}"`, `"${name}"`);
    return JSON.parse(s);
  };
  return { org, person, tool, member, named };
}

describe('the reference inventory through the database (exit criterion 3)', () => {
  it('reads back as PRD 4.3 and reproduces every OV, OR, CAL and CS case', async () => {
    const { member, named, person } = await setup('ref', 1, { tools: true });
    const s = await stackView(await member('owner', 'owner@example.test'), { now: NOW });
    const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
    const back = named(s.inventory);
    expect([back.people, back.tools, back.integrations].map((l) => [...l].sort(byId))).toEqual(
      [ref.people, ref.tools, ref.integrations].map((l) => JSON.parse(canonical([...l].sort(byId)))),
    );
    expect(s.now).toBe('2027-03-01');

    let n = 0;
    for (const c of goldenOverlap.cases as Any[]) {
      const raw = JSON.parse(JSON.stringify(s.raw)) as Any;
      for (const [id, patch] of Object.entries(c.taxonomyPatch as Any)) Object.assign(raw.taxonomy.capabilities.find((x: Any) => x.id === id), patch);
      const r = overlap(s.inventory.tools, compileConfig(raw as RawConfig).taxonomy);
      expect(subset(c.expected, named({ ...r, distinctToolCount: r.distinctToolIds.length })), c.id).toEqual(c.expected);
      n++;
    }
    for (const c of goldenOrphans.cases as Any[]) {
      if (c.toolId === null) expect(subset(c.expected, named({ orphans: orphans(s.inventory.tools, s.inventory.people) })), c.id).toEqual(c.expected);
      else {
        const t = s.inventory.tools.find((x) => x.id === c.toolId)!;
        const patch = { ...c.toolPatch, ...('ownerId' in c.toolPatch && c.toolPatch.ownerId ? { ownerId: person.get(c.toolPatch.ownerId) ?? c.toolPatch.ownerId } : {}) };
        expect({ code: orphanCode({ ...t, ...patch }, s.inventory.people) }, c.id).toEqual(c.expected);
      }
      n++;
    }
    for (const c of goldenCalendar.cases as Any[]) {
      expect(subset(c.expected, named(renewalCalendar(s.inventory.tools, c.decisions, s.cfg, c.now))), c.id).toEqual(c.expected);
      n++;
    }
    for (const c of goldenScenario.cases as Any[]) {
      const r = named(scenario(s.inventory, c.remove, s.cfg, c.now));
      if (c.expected.errors) expect(subset(c.expected, r), c.id).toEqual(c.expected);
      else expect(subset(c.expected.result, r.result ?? {}), c.id).toEqual(c.expected.result);
      n++;
    }
    expect(n).toBe(goldenOverlap.cases.length + goldenOrphans.cases.length + goldenCalendar.cases.length + goldenScenario.cases.length);
  });
});

describe('decisions (exit criteria 2 and 5)', () => {
  it('DC-01, DC-02 and DC-04 through the store; owner linked by email, case folded; every attempt audited', async () => {
    const { member, person, tool } = await setup('dc', 2, { tools: true });
    const ben = await member('member', 'ben.okafor@example.com');
    const dee = await member('member', 'dee.marsh@example.com');
    const ana = await member('admin', 'ANA.Ruiz@Example.com');
    const sendquill = tool.get('sendquill')!;
    const attempt = (kind: string, reason: string) => ({ toolId: sendquill, renewalDate: '2027-04-01', kind, reason });

    expect(await decide(ben, attempt('renegotiate', 'Ask for 15 fewer seats at renewal'), { now: NOW })).toEqual({ code: 'ACCEPTED', seq: 1 });
    expect(await decide(dee, attempt('cut', 'Nobody on my team uses it'), { now: NOW })).toEqual({ code: 'NOT_ALLOWED', seq: null });
    expect(await decide(ana, attempt('cut', 'Consolidate onto Mailorra Campaigns'), { now: NOW })).toEqual({ code: 'ACCEPTED', seq: 2 });

    const rows = await db.stackDecision.findMany({ where: { toolId: sendquill }, orderBy: { seq: 'asc' } });
    expect(rows.map((r) => [r.seq, r.kind, r.supersedes, r.actorPersonId, r.actorRole])).toEqual([
      [1, 'renegotiate', null, person.get('p-ben'), 'member'],
      [2, 'cut', 1, person.get('p-ana'), 'admin'],
    ]);
    const s = await stackView(ben, { now: NOW });
    expect(currentDecision(s.decisions, 'sendquill', '2027-04-01')).toMatchObject({ seq: 2, kind: 'cut', supersedes: 1, at: '2027-03-01' });
    const audits = await db.auditEvent.findMany({ where: { action: { startsWith: 'stack.decision.' } }, orderBy: { id: 'asc' } });
    expect(audits.map((a) => [a.action, (a.data as Any).code])).toEqual([
      ['stack.decision.recorded', 'ACCEPTED'],
      ['stack.decision.refused', 'NOT_ALLOWED'],
      ['stack.decision.recorded', 'ACCEPTED'],
    ]);
  });

  it('the recordDecision action answers NOT_ALLOWED to a member who does not own the tool', async () => {
    const { member, tool } = await setup('dca', 3, { tools: true });
    await member('member', 'dee.marsh@example.com');
    const r = await recordDecision('dca', { toolId: tool.get('sendquill')!, renewalDate: '2027-04-01', kind: 'cut', reason: 'Nobody on my team uses it' });
    expect(r).toEqual({ error: 'Not recorded: NOT_ALLOWED.', code: 'NOT_ALLOWED' });
    expect(await db.stackDecision.count()).toBe(0);
  });

  it('the trigger refuses UPDATE and DELETE of a decision and a configuration version; deleting the org still cascades', async () => {
    const { org, member, tool } = await setup('ao', 4, { tools: true });
    const owner = await member('owner', 'owner@example.test');
    await decide(owner, { toolId: tool.get('mailorra')!, renewalDate: '2027-06-01', kind: 'keep', reason: 'Main email platform' }, { now: NOW });
    await saveConfigVersion(owner, 'renewal', { riskWindowBusinessDays: 15, calendarHorizonDays: 180 });
    await expect(db.stackDecision.updateMany({ where: { orgId: org.id }, data: { kind: 'cut' } })).rejects.toThrow(/StackDecision is append-only/);
    await expect(db.stackDecision.deleteMany({ where: { orgId: org.id } })).rejects.toThrow(/StackDecision is append-only/);
    await expect(db.stackTool.delete({ where: { id: tool.get('mailorra')! } })).rejects.toThrow(/StackDecision is append-only/);
    await expect(db.stackConfigVersion.updateMany({ where: { orgId: org.id }, data: { version: 9 } })).rejects.toThrow(/StackConfigVersion is append-only/);
    await expect(db.stackConfigVersion.deleteMany({ where: { orgId: org.id } })).rejects.toThrow(/StackConfigVersion is append-only/);
    await db.org.delete({ where: { id: org.id } });
    expect([await db.stackDecision.count(), await db.stackTool.count(), await db.stackConfigVersion.count()]).toEqual([0, 0, 0]);
  });

  it("another org's tool or person id is notFound, the same answer as an id that does not exist", async () => {
    const a = await setup('orga', 5, { tools: true });
    const b = await setup('orgb', 6, { tools: true });
    const owner = await a.member('owner', 'owner@example.test');
    const missing = '00000000-0000-4000-8000-ffffffffffff';
    const attempt = (toolId: string) => decide(owner, { toolId, renewalDate: '2027-04-01', kind: 'keep', reason: 'Renew as is for a year' }, { now: NOW });
    await expect(attempt(b.tool.get('sendquill')!)).rejects.toMatchObject({ kind: 'notFound' });
    await expect(attempt(missing)).rejects.toMatchObject({ kind: 'notFound' });
    const edit = { toolId: a.tool.get('tallyfen')!, vendor: 'Tallyfen', product: 'Insights', retired: 'no' as const, capabilities: ['web-analytics'], licenceModel: 'flat' as const };
    const contract = { renewalDate: '2027-11-01', noticeDays: '30', noticeBasis: 'calendar' as const, autoRenew: 'yes' as const, annualCost: '12000' };
    await expect(editStackTool(owner, { ...edit, ...contract, ownerId: b.person.get('p-dee')! })).rejects.toMatchObject({ kind: 'notFound' });
    await expect(editStackTool(owner, { ...edit, ...contract, ownerId: missing })).rejects.toMatchObject({ kind: 'notFound' });
    expect(await db.stackDecision.count()).toBe(0);
  });

  it('a tool edit applies the import’s vendor and product rules: 80 characters, no second active tool (D-091)', async () => {
    const { member, tool } = await setup('names', 5, { tools: true });
    const owner = await member('owner', 'owner@example.test');
    const edit = { toolId: tool.get('tallyfen')!, retired: 'no' as const, capabilities: ['web-analytics'], licenceModel: 'flat' as const };
    const contract = { renewalDate: '2027-11-01', noticeDays: '30', noticeBasis: 'calendar' as const, autoRenew: 'yes' as const, annualCost: '12000' };
    const save = (vendor: string, product: string, retired: 'no' | 'yes' = 'no') => editStackTool(owner, { ...edit, ...contract, vendor, product, retired });
    await expect(save('v'.repeat(81), 'Insights')).rejects.toThrow('Vendor and product may each be at most 80 characters.');
    await expect(save(' sendquill ', 'MAIL')).rejects.toThrow('Not saved: another active tool (sendquill) has this vendor and product.');
    expect(await db.stackTool.count({ where: { id: tool.get('tallyfen')!, vendor: 'Tallyfen', product: 'Insights' } })).toBe(1);
    expect(await db.auditEvent.count({ where: { action: 'stack.tool.edited' } })).toBe(0);
    await expect(save('Tallyfen', 'Insights')).resolves.toEqual({ slug: 'tallyfen' }); // its own name
    await expect(save('Ferrowick', 'DAM')).resolves.toEqual({ slug: 'tallyfen' }); // ferrowick is retired
    await expect(save('Sendquill', 'Mail', 'yes')).resolves.toEqual({ slug: 'tallyfen' }); // a retired tool takes part in no duplicate check
    await expect(save('Sendquill', 'Mail')).rejects.toThrow('Not saved: another active tool (sendquill) has this vendor and product.'); // nor can it come back as a duplicate
  });

  it('the stack actions are discovered by the invariant harness', async () => {
    const found = (await discover()).filter((f) => f.file.includes('stack/actions.ts')).map((f) => f.name);
    expect(found.sort()).toEqual(['commitImport', 'editTool', 'previewImport', 'recordDecision', 'saveConfigVersion']);
  });
});

describe('import (exit criterion 4)', () => {
  it('the IM file previews as IM-01 to IM-10 and writes nothing; a corrected file commits once', async () => {
    const { member, named } = await setup('im', 7, { tools: false });
    const owner = await member('owner', 'owner@example.test');
    const p = named(await previewStackImport(owner, goldenImport.file));
    for (const c of goldenImport.cases as Any[]) {
      if (c.file) continue; // IM-11 is a different file
      const actual = c.line === null ? p : p.rows.find((r: Any) => r.line === c.line);
      expect(subset(c.expected, actual), c.id).toEqual(c.expected);
    }
    expect([await db.stackTool.count(), await db.stackImportBatch.count()]).toEqual([0, 0]);

    const lines = goldenImport.file.split('\n');
    const corrected = [lines[0], ...p.rows.filter((r: Any) => r.status === 'ok').map((r: Any) => lines[r.line - 1])].join('\n') + '\n';
    const r = await commitStackImport(owner, corrected);
    expect(r.committed && r.slugs).toEqual(['mailorra-campaigns', 'sendquill-mail', 'pathwyre-pages']);
    const batch = await db.stackImportBatch.findFirstOrThrow();
    expect([batch.rowCount, batch.sha256.length]).toEqual([3, 64]);
    const s = await stackView(owner, { now: NOW });
    expect(named(s.inventory.tools.find((t) => t.id === 'sendquill-mail'))).toMatchObject({ ownerId: 'p-ben', contract: { renewalDate: '2027-04-01', annualCostCents: 1_800_000 } });

    const again = await commitStackImport(owner, corrected);
    expect(again.committed).toBe(false);
    expect(again.preview.rows.map((row) => row.errors)).toEqual(
      ['mailorra-campaigns', 'sendquill-mail', 'pathwyre-pages'].map((toolId) => [{ code: 'DUPLICATE_TOOL', column: null, toolId }]),
    );
    expect([await db.stackTool.count(), await db.stackImportBatch.count()]).toEqual([3, 1]);
  });
});

describe('the assist flag (D-062)', () => {
  it('is off until the keywords document turns it on, and AI_ENABLED=0 overrides; suggestions cover unknown capability text only', async () => {
    const { member } = await setup('assist', 9, { tools: false });
    const owner = await member('owner', 'owner@example.test');
    const csv = 'vendor,product,capabilities,renewal_date,notice_days,annual_cost,licence_model\nAcme,News,social posting;zzz,2027-06-01,30,100,flat\n';
    const run = async (aiEnabled?: string) => {
      const { cfg } = await stackView(owner);
      return suggestionsFor(await previewStackImport(owner, csv), cfg, assistModel(cfg, aiEnabled));
    };
    expect(await run()).toEqual({});
    const { raw } = await stackView(owner);
    await saveConfigVersion(owner, 'keywords', { ...(raw.keywords as object), assist: true });
    expect(await run()).toEqual({ 'social posting': { capability: 'social-publishing', source: 'template' } });
    expect(await run('0')).toEqual({});
  });
});

describe('the civil date at the edge (D-046)', () => {
  it('turns an instant into the zone’s date on both sides of midnight', () => {
    expect(civilDate(at('2027-03-01T05:59:59Z'), 'America/Chicago')).toBe('2027-02-28');
    expect(civilDate(at('2027-03-01T06:00:00Z'), 'America/Chicago')).toBe('2027-03-01');
    expect(civilDate(at('2027-02-28T23:59:59Z'), 'UTC')).toBe('2027-02-28');
    expect(civilDate(at('2027-03-01T00:00:00Z'), 'UTC')).toBe('2027-03-01');
  });

  it('uses the calendar document’s zone, UTC until set; an unknown zone is refused', async () => {
    const { member } = await setup('tz', 8, { tools: false });
    const owner = await member('owner', 'owner@example.test');
    const instant = at('2027-03-01T05:00:00Z');
    expect((await stackView(owner, { now: instant })).now).toBe('2027-03-01');
    const cal = (timeZone: string) => ({ weekend: ['sat', 'sun'], holidays: [], timeZone });
    await expect(saveConfigVersion(owner, 'calendar', cal('Mars/Olympus'))).rejects.toBeInstanceOf(Refused);
    expect(await saveConfigVersion(owner, 'calendar', cal('America/Chicago'))).toEqual({ kind: 'calendar', version: 1 });
    expect((await stackView(owner, { now: instant })).now).toBe('2027-02-28');
  });

  it('a calendar asOf pins now and says so; a malformed asOf is refused (D-059)', async () => {
    const { member } = await setup('asof', 8, { tools: false });
    const owner = await member('owner', 'owner@example.test');
    const instant = at('2027-03-01T12:00:00Z');
    expect(await stackView(owner, { now: instant })).toMatchObject({ now: '2027-03-01', pinned: false });
    const cal = (asOf: string) => ({ weekend: ['sat', 'sun'], holidays: [], asOf });
    await expect(saveConfigVersion(owner, 'calendar', cal('2027-02-30'))).rejects.toBeInstanceOf(Refused);
    await saveConfigVersion(owner, 'calendar', cal('2027-01-15'));
    expect(await stackView(owner, { now: instant })).toMatchObject({ now: '2027-01-15', pinned: true });
  });
});
