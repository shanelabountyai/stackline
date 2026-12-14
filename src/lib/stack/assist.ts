// The AI assist (PRD 13), behind a fake. There is no provider here and no network: FakeModel returns fixture text.
// Output is a suggestion or a draft for a person; it never sets a capability, decision or status.
import type { KeywordRules, StackConfig, Taxonomy } from './config';
import { currentDecision, type DecisionEntry } from './decisions';
import { displayName, type Inventory } from './inventory';
import { formatMoney } from './money';
import { orphanCode } from './orphans';
import { overlap } from './overlap';
import { renewalStatus } from './renewal';
import { shelfware } from './shelfware';

export type AssistTask = 'categorise' | 'brief';
export interface ModelPort {
  complete(task: AssistTask, input: string): string | null;
}
export type FakeResponse = { task: AssistTask; input: string; output: string };

/** Returns the fixture output for an exactly matching (task, input), else null. The only ModelPort in this repository. */
export class FakeModel implements ModelPort {
  constructor(private readonly responses: readonly FakeResponse[]) {}
  complete(task: AssistTask, input: string): string | null {
    return this.responses.find((r) => r.task === task && r.input === input)?.output ?? null;
  }
}

export type CategoriseResult = { capability: string | null; source: 'fake_model' | 'template' | 'none' };

const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function phraseIn(words: readonly string[], phrase: string): boolean {
  const p = tokens(phrase);
  if (p.length === 0) return false;
  for (let i = 0; i + p.length <= words.length; i += 1) if (p.every((w, j) => words[i + j] === w)) return true;
  return false;
}

export function categoriseByTemplate(description: string, keywords: KeywordRules): string | null {
  const words = tokens(description);
  for (const rule of keywords.rules) if (rule.phrases.some((p) => phraseIn(words, p))) return rule.capability;
  return null;
}

export function categorise(description: string, model: ModelPort, taxonomy: Taxonomy, keywords: KeywordRules): CategoriseResult {
  const raw = model.complete('categorise', description);
  if (raw !== null) {
    try {
      const v = JSON.parse(raw) as unknown;
      const cap = typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as { capability?: unknown }).capability : undefined;
      if (typeof cap === 'string' && taxonomy.byId.has(cap)) return { capability: cap, source: 'fake_model' };
    } catch {
      // not JSON: fall through to the template
    }
  }
  const cap = categoriseByTemplate(description, keywords);
  return cap === null ? { capability: null, source: 'none' } : { capability: cap, source: 'template' };
}

export const MAX_BRIEF_LENGTH = 1200;

function daysText(status: string, left: number | null, decisionKind: string | null): string {
  switch (status) {
    case 'at_risk':
      return `${left} business ${left === 1 ? 'day' : 'days'} left; at risk`;
    case 'ok':
      return `${left} business ${left === 1 ? 'day' : 'days'} left`;
    case 'missed':
      return 'notice deadline passed';
    case 'decided':
      return `decided: ${decisionKind}`;
    case 'renewal_past':
      return 'renewal date passed';
    default:
      return status;
  }
}

/** The template brief, exactly as PRD 13 states it. */
export function briefTemplate(inv: Inventory, decisions: readonly DecisionEntry[], toolId: string, cfg: StackConfig, now: string): string {
  const tool = inv.tools.find((t) => t.id === toolId);
  if (!tool || tool.status !== 'active') throw new RangeError(`no active tool ${toolId}`);
  const owner = inv.people.find((p) => p.id === tool.ownerId);
  const st = renewalStatus(tool, decisions, cfg, now);
  const kind = currentDecision(decisions, tool.id, tool.contract.renewalDate)?.kind ?? null;
  const findings: string[] = [];
  const caps = overlap(inv.tools, cfg.taxonomy).findings.filter((f) => f.toolIds.includes(tool.id)).map((f) => f.capability);
  if (caps.length) findings.push(`overlap in ${caps.join(', ')}`);
  const sw = shelfware(tool, cfg.shelfware);
  if (sw.status === 'flagged') findings.push(`shelfware (${sw.reasons.join(', ')})`);
  if (orphanCode(tool, inv.people)) findings.push('no active owner');
  const lines = [
    `Renewal brief: ${displayName(tool)}`,
    `Owner: ${owner ? owner.name : 'none'}`,
    `Renews ${st.renewalDate}. Notice deadline ${st.deadline} (${daysText(st.status, st.businessDaysLeft, kind)}).`,
    tool.seats && tool.licenceModel === 'per_seat'
      ? `Annual cost ${formatMoney(tool.contract.annualCostCents)}. Seats: ${tool.seats.purchased} bought, ${tool.seats.assigned} assigned, ${tool.seats.active} active.`
      : `Annual cost ${formatMoney(tool.contract.annualCostCents)}.`,
    `Findings: ${findings.length ? findings.join('; ') : 'none'}.`,
    'Decision needed: keep, renegotiate or cut, with a reason.',
    'Drafted from a template, not by a model.',
  ];
  return lines.join('\n');
}

export function renewalBrief(
  inv: Inventory,
  decisions: readonly DecisionEntry[],
  toolId: string,
  cfg: StackConfig,
  model: ModelPort,
  now: string,
): { text: string; source: 'fake_model' | 'template' } {
  const tool = inv.tools.find((t) => t.id === toolId);
  const raw = model.complete('brief', `${toolId}@${now}`);
  if (tool && raw !== null && raw.length <= MAX_BRIEF_LENGTH && raw.includes(displayName(tool))) return { text: raw, source: 'fake_model' };
  return { text: briefTemplate(inv, decisions, toolId, cfg, now), source: 'template' };
}
