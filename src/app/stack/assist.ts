import { env } from '@/core/env';
import { type CategoriseResult, type FakeResponse, type ImportPreview, type ModelPort, type StackConfig, FakeModel, categorise } from '@/lib/stack';
import fake from '../../../fixtures/assist/fake-model.json';

// The assist's flag and its only model (PRD 13, D-062). On only when the org's keywords document says "assist": true;
// AI_ENABLED=0 turns it off regardless. There is no provider: FakeModel returns fixture text, else the template runs.
export function assistModel(cfg: StackConfig, aiEnabled: string | undefined = env.AI_ENABLED): ModelPort | null {
  return aiEnabled !== '0' && cfg.keywords.assist === true ? new FakeModel(fake.responses as FakeResponse[]) : null;
}

/** For each capability text the import preview did not recognise, a suggestion for a person to type in, or nothing. */
export function suggestionsFor(preview: ImportPreview, cfg: StackConfig, model: ModelPort | null): Record<string, CategoriseResult> {
  const out: Record<string, CategoriseResult> = {};
  if (!model) return out;
  for (const { piece, code } of preview.rows.flatMap((r) => r.errors)) {
    if (code !== 'UNKNOWN_CAPABILITY' || piece === undefined) continue;
    const r = categorise(piece, model, cfg.taxonomy, cfg.keywords);
    if (r.capability !== null) out[piece] = r;
  }
  return out;
}
