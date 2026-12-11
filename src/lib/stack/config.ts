// Validated configuration (PRD design rule 4). Every value in config/stack/ is illustrative.
import { z } from 'zod';
import { StackConfigError, compileCalendar, type BusinessCalendar, type CalendarConfig } from './calendar';
import { WEEKDAYS } from './dates';

const int = z.number().int();
const capabilitySchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  name: z.string().min(1),
  group: z.string().min(1),
  overlapExempt: z.boolean(),
  aliases: z.array(z.string().min(1)),
});
export const taxonomySchema = z.object({ illustrative: z.boolean().optional(), capabilities: z.array(capabilitySchema).min(1) });
export const calendarSchema = z.object({ illustrative: z.boolean().optional(), weekend: z.array(z.enum(WEEKDAYS as [string, ...string[]])), holidays: z.array(z.string()) });
export const renewalSchema = z.object({ illustrative: z.boolean().optional(), riskWindowBusinessDays: int.min(0).max(260), calendarHorizonDays: int.min(1).max(3660) });
export const shelfwareSchema = z.object({
  illustrative: z.boolean().optional(),
  minSeats: int.min(1),
  unassignedThresholdBps: int.min(1).max(10000),
  inactiveThresholdBps: int.min(1).max(10000),
});
export const keywordsSchema = z.object({
  illustrative: z.boolean().optional(),
  assist: z.boolean().optional(), // the assist's flag, off when absent (D-062)
  rules: z.array(z.object({ phrases: z.array(z.string().min(1)).min(1), capability: z.string() })),
});

export type Capability = z.infer<typeof capabilitySchema>;
export type Taxonomy = { capabilities: Capability[]; byId: ReadonlyMap<string, Capability>; lookup: ReadonlyMap<string, string> };
export type RenewalRules = z.infer<typeof renewalSchema>;
export type ShelfwareRules = z.infer<typeof shelfwareSchema>;
export type KeywordRules = z.infer<typeof keywordsSchema>;
export type StackConfig = { taxonomy: Taxonomy; calendar: BusinessCalendar; renewal: RenewalRules; shelfware: ShelfwareRules; keywords: KeywordRules };
export type RawConfig = { taxonomy: unknown; calendar: unknown; renewal: unknown; shelfware: unknown; keywords: unknown };

/** Lowercase, trim, collapse internal whitespace: the form every taxonomy match uses. */
export function normKey(s: string): string {
  return s.trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ');
}

function parse<T>(schema: z.ZodType<T>, raw: unknown, code: string): T {
  const r = schema.safeParse(raw);
  if (!r.success) throw new StackConfigError(code, r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  return r.data;
}

export function compileTaxonomy(raw: unknown): Taxonomy {
  const t = parse(taxonomySchema, raw, 'TAXONOMY_INVALID');
  const byId = new Map<string, Capability>();
  const lookup = new Map<string, string>();
  for (const c of t.capabilities) {
    if (byId.has(c.id)) throw new StackConfigError('TAXONOMY_INVALID', `duplicate id ${c.id}`);
    byId.set(c.id, c);
  }
  // Each id, name and alias belongs to one capability only; a capability's own strings may coincide (PRD 4.1, D-019).
  for (const c of t.capabilities) {
    for (const s of [c.id, c.name, ...c.aliases]) {
      const k = normKey(s);
      const owner = lookup.get(k);
      if (owner !== undefined && owner !== c.id) throw new StackConfigError('TAXONOMY_INVALID', `"${s}" names both ${owner} and ${c.id}`);
      lookup.set(k, c.id);
    }
  }
  return { capabilities: t.capabilities, byId, lookup };
}

export function compileConfig(raw: RawConfig): StackConfig {
  const taxonomy = compileTaxonomy(raw.taxonomy);
  const cal = parse(calendarSchema, raw.calendar, 'CALENDAR_INVALID') as CalendarConfig;
  const keywords = parse(keywordsSchema, raw.keywords, 'KEYWORDS_INVALID');
  for (const r of keywords.rules) if (!taxonomy.byId.has(r.capability)) throw new StackConfigError('KEYWORDS_INVALID', `unknown capability ${r.capability}`);
  return {
    taxonomy,
    calendar: compileCalendar(cal),
    renewal: parse(renewalSchema, raw.renewal, 'RENEWAL_RULES_INVALID'),
    shelfware: parse(shelfwareSchema, raw.shelfware, 'SHELFWARE_RULES_INVALID'),
    keywords,
  };
}
