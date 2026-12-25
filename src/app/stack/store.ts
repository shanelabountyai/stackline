import { createHash } from 'node:crypto';
import { notFound } from 'next/navigation';
import { audit } from '@/core/audit';
import type { OrgCtx } from '@/core/authz/guards';
import { now as clockNow } from '@/core/clock';
import { type Tx, withOrg } from '@/core/db/rls';
import { Refused } from '@/core/errors';
import type { Prisma } from '@/generated/prisma/client';
import {
  type DecisionEntry,
  type DecisionKind,
  type Integration,
  type Inventory,
  type Person,
  type RawConfig,
  type StackConfig,
  type TemplateRole,
  type Tool,
  MAX_NAME_LENGTH,
  StackConfigError,
  compileConfig,
  parseDate,
  parseMoney,
  previewImport,
  recordDecision,
  slugFor,
  toolNameIssue,
  validateTool,
} from '@/lib/stack';
import calendarDefault from '../../../config/stack/calendar.json';
import keywordsDefault from '../../../config/stack/assist-keywords.json';
import renewalDefault from '../../../config/stack/renewal.json';
import shelfwareDefault from '../../../config/stack/shelfware.json';
import taxonomyDefault from '../../../config/stack/taxonomy.json';

// The stack store (PHASE-2-PLAN 2.4, 2.5): the one place rows become the Phase 1 engines' types and back. Every read
// and write runs inside withOrg. "now" is the clock's instant turned into the org's civil date here, at the edge
// (D-046), and passed into the engines; nothing they compute is stored (CLAUDE.md rule 3). Only this file inserts
// StackDecision, and nothing updates or deletes one (rule 4; a trigger refuses it too).

export const KINDS = ['taxonomy', 'calendar', 'renewal', 'shelfware', 'keywords'] as const;
export type Kind = (typeof KINDS)[number];
const DEFAULTS: RawConfig = { taxonomy: taxonomyDefault, calendar: calendarDefault, renewal: renewalDefault, shelfware: shelfwareDefault, keywords: keywordsDefault };

// ---- dates at the edge

/** The civil date (`YYYY-MM-DD`) of an instant in an IANA zone. */
export function civilDate(instant: Date, timeZone: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

/** The org's zone: the calendar document's `timeZone`, UTC until one is set (D-046, D-050). */
export const zoneOf = (raw: RawConfig) => (raw.calendar as { timeZone?: unknown }).timeZone;
const zoneOrUtc = (raw: RawConfig) => (typeof zoneOf(raw) === 'string' ? (zoneOf(raw) as string) : 'UTC');

/** A pinned "now" (PHASE-3-PLAN decision 2, D-059): the calendar document's optional `asOf` date, or undefined. */
export const asOfOf = (raw: RawConfig) => (raw.calendar as { asOf?: unknown }).asOf;
const validAsOf = (d: unknown) => typeof d === 'string' && parseDate(d) !== null;

export function validZone(z: unknown): boolean {
  if (typeof z !== 'string' || z === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
}

// A @db.Date column round-trips as UTC midnight (the connection runs at timezone=UTC, src/core/db/index.ts).
const toDb = (civil: string) => new Date(`${civil}T00:00:00Z`);
const fromDb = (d: Date) => d.toISOString().slice(0, 10);

// ---- configuration

async function currentRaw(tx: Tx, orgId: string): Promise<{ raw: RawConfig; versions: Record<Kind, number> }> {
  const rows = await tx.stackConfigVersion.findMany({ where: { orgId }, orderBy: [{ kind: 'asc' }, { version: 'asc' }] });
  const raw = { ...DEFAULTS };
  const versions = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;
  for (const r of rows) {
    if (!(KINDS as readonly string[]).includes(r.kind)) continue;
    raw[r.kind as Kind] = r.doc;
    versions[r.kind as Kind] = r.version; // ascending, so the last is current
  }
  return { raw, versions };
}

// ---- reading

export type StackState = {
  cfg: StackConfig;
  raw: RawConfig;
  versions: Record<Kind, number>;
  now: string;
  /** true when `now` comes from the calendar document's asOf, not the clock */
  pinned: boolean;
  inventory: Inventory;
  decisions: DecisionEntry[];
  /** row id ↔ engine id (slug) for tools */
  toolRowId: ReadonlyMap<string, string>;
  toolSlug: ReadonlyMap<string, string>;
};

export async function loadStack(tx: Tx, orgId: string, instant: Date = clockNow()): Promise<StackState> {
  const { raw, versions } = await currentRaw(tx, orgId);
  const cfg = compileConfig(raw);
  const [people, tools, integrations, decisions] = await Promise.all([
    tx.stackPerson.findMany({ where: { orgId }, orderBy: { id: 'asc' } }),
    tx.stackTool.findMany({ where: { orgId }, orderBy: { slug: 'asc' } }),
    tx.stackIntegration.findMany({ where: { orgId }, orderBy: { id: 'asc' } }),
    tx.stackDecision.findMany({ where: { orgId }, orderBy: { seq: 'asc' } }),
  ]);
  const toolSlug = new Map(tools.map((t) => [t.id, t.slug]));
  const slug = (id: string) => toolSlug.get(id)!;
  return {
    cfg,
    raw,
    versions,
    now: validAsOf(asOfOf(raw)) ? (asOfOf(raw) as string) : civilDate(instant, zoneOrUtc(raw)),
    pinned: validAsOf(asOfOf(raw)),
    inventory: {
      people: people.map((p): Person => ({ id: p.id, name: p.name, email: p.email, active: p.active })),
      tools: tools.map(
        (t): Tool => ({
          id: t.slug,
          vendor: t.vendor,
          product: t.product,
          status: t.retired ? 'retired' : 'active',
          capabilities: [...t.capabilities].sort(),
          ownerId: t.ownerId,
          licenceModel: t.licenceModel as Tool['licenceModel'],
          seats: t.seatsPurchased === null ? null : { purchased: t.seatsPurchased, assigned: t.seatsAssigned ?? 0, active: t.seatsActive ?? 0 },
          contract: {
            renewalDate: fromDb(t.renewalDate),
            noticeDays: t.noticeDays,
            noticeBasis: t.noticeBasis as Tool['contract']['noticeBasis'],
            autoRenew: t.autoRenew,
            annualCostCents: t.annualCostCents,
          },
        }),
      ),
      integrations: integrations.map((i): Integration => ({ id: i.id, from: slug(i.fromToolId), to: slug(i.toToolId), label: i.label })),
    },
    decisions: decisions.map(
      (d): DecisionEntry => ({
        seq: d.seq,
        toolId: slug(d.toolId),
        renewalDate: fromDb(d.renewalDate),
        kind: d.kind as DecisionKind,
        reason: d.reason,
        actorPersonId: d.actorPersonId,
        actorRole: d.actorRole as TemplateRole,
        at: fromDb(d.at),
        supersedes: d.supersedes,
      }),
    ),
    toolRowId: new Map(tools.map((t) => [t.slug, t.id])),
    toolSlug,
  };
}

/** Everything a member may read (PRD 12): any member of the org. */
export const stackView = (ctx: OrgCtx, opts: { now?: Date } = {}) => withOrg(ctx, (tx) => loadStack(tx, ctx.orgId, opts.now));

/** The signed-in user's person in this org, by email, case folded (D-047), or null. */
async function personOf(tx: Tx, ctx: OrgCtx): Promise<string | null> {
  const u = await tx.user.findUnique({ where: { id: ctx.userId }, select: { email: true } });
  if (!u) return null;
  const p = await tx.stackPerson.findUnique({ where: { orgId_email: { orgId: ctx.orgId, email: u.email.trim().toLowerCase() } }, select: { id: true } });
  return p?.id ?? null;
}

/** The signed-in user as a decision actor, for showing or hiding the decision form (the engine still decides). */
export const viewerActor = (ctx: OrgCtx) => withOrg(ctx, async (tx) => ({ personId: await personOf(tx, ctx), role: ctx.role as TemplateRole }));

/** A tool row of this org by id, or notFound() before any other answer (INV-01 to 04). */
async function toolRow(tx: Tx, ctx: OrgCtx, id: string) {
  const t = await tx.stackTool.findFirst({ where: { orgId: ctx.orgId, id } });
  if (!t) notFound();
  return t;
}

// ---- decisions

export type DecisionInput = { toolId: string; renewalDate: string; kind: string; reason: string };

/** The engine decides (PRD 10); an accepted entry is appended. Every attempt writes an audit event. */
export async function decide(ctx: OrgCtx, input: DecisionInput, opts: { now?: Date } = {}) {
  return withOrg(ctx, async (tx) => {
    const row = await toolRow(tx, ctx, input.toolId);
    const s = await loadStack(tx, ctx.orgId, opts.now);
    const actor = { personId: await personOf(tx, ctx), role: ctx.role as TemplateRole };
    const r = recordDecision(s.decisions, { ...input, toolId: row.slug }, actor, s.inventory.tools, s.now);
    // ponytail: seq is max+1 read in this transaction; a concurrent decision hits the (orgId, seq) unique key and fails
    // rather than forking the trail. Retry or a row lock if that ever happens in practice.
    if (r.entry) {
      const e = r.entry;
      await tx.stackDecision.create({
        data: {
          orgId: ctx.orgId,
          seq: e.seq,
          toolId: row.id,
          renewalDate: toDb(e.renewalDate),
          kind: e.kind,
          reason: e.reason,
          actorPersonId: e.actorPersonId,
          actorUserId: ctx.userId,
          actorRole: e.actorRole,
          at: toDb(e.at),
          supersedes: e.supersedes,
        },
      });
    }
    const data = { code: r.code, renewalDate: input.renewalDate, kind: input.kind, seq: r.entry?.seq ?? null, supersedes: r.entry?.supersedes ?? null };
    await audit(ctx, r.entry ? 'stack.decision.recorded' : 'stack.decision.refused', { targetType: 'stackTool', targetId: row.id, data }, tx);
    return { code: r.code, seq: r.entry?.seq ?? null };
  });
}

// ---- import

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

export async function previewStackImport(ctx: OrgCtx, csv: string) {
  return withOrg(ctx, async (tx) => {
    const s = await loadStack(tx, ctx.orgId);
    return previewImport(csv, s.cfg.taxonomy, s.inventory.people, s.inventory.tools);
  });
}

/** Re-runs the preview on the same bytes and writes every row in one transaction, or nothing (D-026). */
export async function commitStackImport(ctx: OrgCtx, csv: string) {
  return withOrg(ctx, async (tx) => {
    const s = await loadStack(tx, ctx.orgId);
    const preview = previewImport(csv, s.cfg.taxonomy, s.inventory.people, s.inventory.tools);
    if (!preview.summary.commitAllowed) return { committed: false as const, preview };
    const taken = new Set(s.toolRowId.keys());
    const slugs: string[] = [];
    for (const row of preview.rows) {
      const t = row.tool!;
      const slug = slugFor(t.vendor, t.product, taken);
      taken.add(slug);
      slugs.push(slug);
      await tx.stackTool.create({
        data: {
          orgId: ctx.orgId,
          slug,
          vendor: t.vendor,
          product: t.product,
          capabilities: t.capabilities,
          ownerId: t.ownerId,
          licenceModel: t.licenceModel,
          seatsPurchased: t.seats?.purchased ?? null,
          seatsAssigned: t.seats?.assigned ?? null,
          seatsActive: t.seats?.active ?? null,
          renewalDate: toDb(t.renewalDate),
          noticeDays: t.noticeDays,
          noticeBasis: t.noticeBasis,
          autoRenew: t.autoRenew,
          annualCostCents: t.annualCostCents,
        },
      });
    }
    const batch = await tx.stackImportBatch.create({ data: { orgId: ctx.orgId, sha256: sha256(csv), rowCount: slugs.length, actorUserId: ctx.userId } });
    await audit(ctx, 'stack.import.committed', { targetType: 'stackImportBatch', targetId: batch.id, data: { sha256: batch.sha256, rowCount: slugs.length, tools: slugs } }, tx);
    return { committed: true as const, preview, batchId: batch.id, slugs };
  });
}

// ---- tool edit

export type ToolInput = {
  toolId: string;
  vendor: string;
  product: string;
  retired: 'no' | 'yes';
  capabilities: string[];
  ownerId?: string;
  licenceModel: 'per_seat' | 'flat';
  seatsPurchased?: string;
  seatsAssigned?: string;
  seatsActive?: string;
  renewalDate: string;
  noticeDays: string;
  noticeBasis: 'calendar' | 'business';
  autoRenew: 'yes' | 'no';
  annualCost: string;
};

const DIGITS = /^\d{1,9}$/;
const int = (s: string | undefined) => (s !== undefined && DIGITS.test(s.trim()) ? Number(s.trim()) : null);

/** Replaces a tool's facts; the engine's validateTool is the one check (PRD 4.2). The slug never changes. */
export async function editStackTool(ctx: OrgCtx, input: ToolInput) {
  return withOrg(ctx, async (tx) => {
    const row = await toolRow(tx, ctx, input.toolId);
    if (input.ownerId && !(await tx.stackPerson.findFirst({ where: { orgId: ctx.orgId, id: input.ownerId }, select: { id: true } }))) notFound();
    const s = await loadStack(tx, ctx.orgId);
    const vendor = input.vendor.trim();
    const product = input.product.trim();
    if (!vendor || !product) throw new Refused('Vendor and product are required.');
    // The import's vendor and product rules (review 2026-12-15 item 6, D-091): 80 characters, no second active tool
    // with the same vendor and product.
    const named = toolNameIssue({ id: row.slug, vendor, product, status: input.retired === 'yes' ? 'retired' : 'active' }, s.inventory.tools);
    if (named?.code === 'BAD_VALUE') throw new Refused(`Vendor and product may each be at most ${MAX_NAME_LENGTH} characters.`);
    if (named?.code === 'DUPLICATE_TOOL') throw new Refused(`Not saved: another active tool (${named.toolId}) has this vendor and product.`);
    const seatInts = [int(input.seatsPurchased), int(input.seatsAssigned), int(input.seatsActive)];
    const seats = input.licenceModel === 'per_seat' && seatInts.every((n) => n !== null) ? { purchased: seatInts[0]!, assigned: seatInts[1]!, active: seatInts[2]! } : null;
    const noticeDays = int(input.noticeDays);
    const annualCostCents = parseMoney(input.annualCost.trim());
    if (noticeDays === null) throw new Refused('Notice days must be a whole number.');
    if (annualCostCents === null) throw new Refused('Annual cost is not an amount.');
    if (parseDate(input.renewalDate.trim()) === null) throw new Refused('Renewal date must be YYYY-MM-DD.');
    const tool: Tool = {
      id: row.slug,
      vendor,
      product,
      status: input.retired === 'yes' ? 'retired' : 'active',
      capabilities: [...new Set(input.capabilities.map((c) => c.trim()))].sort(),
      ownerId: input.ownerId ?? null,
      licenceModel: input.licenceModel,
      seats,
      contract: { renewalDate: input.renewalDate.trim(), noticeDays, noticeBasis: input.noticeBasis, autoRenew: input.autoRenew === 'yes', annualCostCents },
    };
    const code = validateTool(tool, s.cfg.taxonomy);
    if (code) throw new Refused(`Not saved: ${code}.`);
    const data = {
      vendor,
      product,
      retired: tool.status === 'retired',
      capabilities: tool.capabilities,
      ownerId: tool.ownerId,
      licenceModel: tool.licenceModel,
      seatsPurchased: seats?.purchased ?? null,
      seatsAssigned: seats?.assigned ?? null,
      seatsActive: seats?.active ?? null,
      renewalDate: toDb(tool.contract.renewalDate),
      noticeDays,
      noticeBasis: tool.contract.noticeBasis,
      autoRenew: tool.contract.autoRenew,
      annualCostCents,
    };
    await tx.stackTool.update({ where: { id: row.id }, data });
    await audit(ctx, 'stack.tool.edited', { targetType: 'stackTool', targetId: row.id, data: { ...data, renewalDate: tool.contract.renewalDate } }, tx);
    return { slug: row.slug };
  });
}

// ---- configuration versions

/** A new version of one document, compiled with the rest of the current set first (PRD design rule 6). */
export async function saveConfigVersion(ctx: OrgCtx, kind: Kind, doc: unknown) {
  return withOrg(ctx, async (tx) => {
    const { raw, versions } = await currentRaw(tx, ctx.orgId);
    try {
      compileConfig({ ...raw, [kind]: doc });
    } catch (e) {
      if (e instanceof StackConfigError) throw new Refused(`Not saved: ${e.message}`);
      throw e;
    }
    const zone = kind === 'calendar' ? zoneOf({ ...raw, calendar: doc }) : undefined; // compiled above, so an object
    if (zone !== undefined && !validZone(zone)) throw new Refused('Not saved: timeZone is not an IANA time zone.');
    const asOf = kind === 'calendar' ? asOfOf({ ...raw, calendar: doc }) : undefined;
    if (asOf !== undefined && !validAsOf(asOf)) throw new Refused('Not saved: asOf is not a YYYY-MM-DD date.');
    const version = versions[kind] + 1;
    const json = doc as Prisma.InputJsonValue;
    const row = await tx.stackConfigVersion.create({ data: { orgId: ctx.orgId, kind, version, doc: json, sha256: sha256(JSON.stringify(doc)), createdById: ctx.userId } });
    await audit(ctx, 'stack.config.saved', { targetType: 'stackConfigVersion', targetId: row.id, data: { kind, version, sha256: row.sha256 } }, tx);
    return { kind, version };
  });
}
