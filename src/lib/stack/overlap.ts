// Overlap (PRD 8.1): two or more active tools in one capability that is not exempt.
import type { Taxonomy } from './config';
import { activeTools, type Tool } from './inventory';

export type OverlapFinding = { capability: string; toolIds: string[]; costCents: number };
export type OverlapSummary = { findings: OverlapFinding[]; distinctToolIds: string[]; distinctCostCents: number };

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function overlap(tools: readonly Tool[], taxonomy: Taxonomy): OverlapSummary {
  const active = activeTools(tools);
  const findings: OverlapFinding[] = [];
  for (const cap of [...taxonomy.capabilities].sort((a, b) => cmp(a.id, b.id))) {
    if (cap.overlapExempt) continue;
    const ts = active.filter((t) => t.capabilities.includes(cap.id)).sort((a, b) => cmp(a.id, b.id));
    if (ts.length >= 2) findings.push({ capability: cap.id, toolIds: ts.map((t) => t.id), costCents: ts.reduce((s, t) => s + t.contract.annualCostCents, 0) });
  }
  const distinct = [...new Set(findings.flatMap((f) => f.toolIds))].sort(cmp);
  const cost = distinct.reduce((s, id) => s + active.find((t) => t.id === id)!.contract.annualCostCents, 0);
  return { findings, distinctToolIds: distinct, distinctCostCents: cost };
}
