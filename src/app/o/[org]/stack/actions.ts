'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { orgAction, ref } from '@/core/authz/action';
import type { OrgCtx } from '@/core/authz/guards';
import { Refused } from '@/core/errors';
import { assistModel, suggestionsFor } from '@/app/stack/assist';
import { KINDS, commitStackImport as commit, decide, editStackTool as edit, previewStackImport as preview, saveConfigVersion as save, stackView } from '@/app/stack/store';
import type { ImportPreview } from '@/lib/stack';

// PHASE-2-PLAN 2.5. Role checks are PRD 12's: import, tool edits and configuration need org.update (owner, admin); a
// decision needs only membership, and the engine answers NOT_ALLOWED to a member who does not own the tool. Fields are
// plain strings and enums so every value reaches the store, which looks the row up (notFound for another org's id)
// before it validates anything.

const text = (max: number) => z.string().max(max);
const csv = z.object({ csv: text(1_000_000) });
const refresh = (ctx: OrgCtx) => revalidatePath(`/o/${ctx.slug}/stack`, 'layout');

async function suggest(ctx: OrgCtx, p: ImportPreview) {
  const { cfg } = await stackView(ctx);
  return suggestionsFor(p, cfg, assistModel(cfg));
}

/** Returns what a commit would write and why rows are refused. Writes nothing. */
export const previewImport = orgAction('org.update', csv, async (ctx, i) => {
  const p = await preview(ctx, i.csv);
  return { preview: p, suggestions: await suggest(ctx, p) };
});

/** All or nothing (D-026): refused, with the preview, unless every row is clean. */
export const commitImport = orgAction('org.update', csv, async (ctx, i) => {
  const r = await commit(ctx, i.csv);
  if (!r.committed) return { error: `Not imported: ${r.preview.summary.withErrors} row(s) with errors.`, preview: r.preview, suggestions: await suggest(ctx, r.preview) };
  refresh(ctx);
  return { notice: `Imported ${r.slugs.length} tool(s).`, preview: r.preview, slugs: r.slugs };
});

export const recordDecision = orgAction(
  null,
  z.object({ toolId: ref('stackTool'), renewalDate: text(10), kind: text(20), reason: text(2000) }),
  async (ctx, i) => {
    const r = await decide(ctx, i);
    if (r.code !== 'ACCEPTED') return { error: `Not recorded: ${r.code}.`, code: r.code };
    refresh(ctx);
    return { notice: `Recorded as decision ${r.seq}.`, code: r.code, seq: r.seq };
  },
);

const yesNo = z.enum(['no', 'yes']);
export const editTool = orgAction(
  'org.update',
  z.object({
    toolId: ref('stackTool'),
    vendor: text(200),
    product: text(200),
    retired: yesNo,
    capabilities: z.array(text(60)).max(50),
    ownerId: ref('stackPerson').optional(),
    licenceModel: z.enum(['per_seat', 'flat']),
    seatsPurchased: text(12).optional(),
    seatsAssigned: text(12).optional(),
    seatsActive: text(12).optional(),
    renewalDate: text(10),
    noticeDays: text(12),
    noticeBasis: z.enum(['calendar', 'business']),
    autoRenew: z.enum(['yes', 'no']),
    annualCost: text(40),
  }),
  async (ctx, i) => {
    const r = await edit(ctx, i);
    refresh(ctx);
    return { notice: `Saved ${r.slug}.` };
  },
);

/** One whole JSON document per kind, compiled with the rest of the current set before it is written. */
export const saveConfigVersion = orgAction('org.update', z.object({ kind: z.enum(KINDS), doc: text(200_000) }), async (ctx, i) => {
  let doc: unknown;
  try {
    doc = JSON.parse(i.doc);
  } catch {
    throw new Refused('That is not valid JSON.');
  }
  const r = await save(ctx, i.kind, doc);
  refresh(ctx);
  return { notice: `${r.kind}: version ${r.version}.` };
});
