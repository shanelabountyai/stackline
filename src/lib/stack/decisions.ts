// Decisions and the trail (PRD section 10). Append-only: nothing here edits or removes an entry.
import { parseDate } from './dates';
import type { Tool } from './inventory';

export type DecisionKind = 'keep' | 'renegotiate' | 'cut';
export const DECISION_KINDS: readonly DecisionKind[] = ['keep', 'renegotiate', 'cut'];
export type TemplateRole = 'owner' | 'admin' | 'member' | 'scorekeeper';
export type Actor = { personId: string | null; role: TemplateRole };
export type DecisionAttempt = { toolId: string; renewalDate: string; kind: string; reason: string };
export type DecisionEntry = {
  seq: number;
  toolId: string;
  renewalDate: string;
  kind: DecisionKind;
  reason: string;
  actorPersonId: string | null;
  actorRole: TemplateRole;
  at: string;
  supersedes: number | null;
};
export type DecisionCode = 'UNKNOWN_TOOL' | 'TOOL_RETIRED' | 'NOT_ALLOWED' | 'STALE_RENEWAL' | 'BAD_KIND' | 'REASON_REQUIRED' | 'ACCEPTED';
export const MIN_REASON_LENGTH = 10;

export function currentDecision(trail: readonly DecisionEntry[], toolId: string, renewalDate: string): DecisionEntry | null {
  let best: DecisionEntry | null = null;
  for (const e of trail) if (e.toolId === toolId && e.renewalDate === renewalDate && (best === null || e.seq > best.seq)) best = e;
  return best;
}

export function mayDecide(actor: Actor, tool: Tool): boolean {
  if (actor.role === 'owner' || actor.role === 'admin') return true;
  return actor.personId !== null && tool.ownerId !== null && actor.personId === tool.ownerId;
}

/** First matching code in the PRD's precedence; an accepted attempt also returns the entry to append. */
export function recordDecision(
  trail: readonly DecisionEntry[],
  attempt: DecisionAttempt,
  actor: Actor,
  tools: readonly Tool[],
  now: string,
): { code: DecisionCode; entry: DecisionEntry | null } {
  if (parseDate(now) === null) throw new RangeError(`now is not a date: ${now}`);
  const tool = tools.find((t) => t.id === attempt.toolId);
  if (!tool) return { code: 'UNKNOWN_TOOL', entry: null };
  if (tool.status === 'retired') return { code: 'TOOL_RETIRED', entry: null };
  if (!mayDecide(actor, tool)) return { code: 'NOT_ALLOWED', entry: null };
  if (attempt.renewalDate !== tool.contract.renewalDate) return { code: 'STALE_RENEWAL', entry: null };
  if (!(DECISION_KINDS as readonly string[]).includes(attempt.kind)) return { code: 'BAD_KIND', entry: null };
  const reason = attempt.reason.trim();
  if (reason.length < MIN_REASON_LENGTH) return { code: 'REASON_REQUIRED', entry: null };
  const last = trail.reduce((m, e) => (e.seq > m ? e.seq : m), 0);
  const current = currentDecision(trail, tool.id, attempt.renewalDate);
  return {
    code: 'ACCEPTED',
    entry: {
      seq: last + 1,
      toolId: tool.id,
      renewalDate: attempt.renewalDate,
      kind: attempt.kind as DecisionKind,
      reason,
      actorPersonId: actor.personId,
      actorRole: actor.role,
      at: now,
      supersedes: current ? current.seq : null,
    },
  };
}
