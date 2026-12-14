// stack:demo-numbers — prints every figure docs/DEMO.md and README.md quote (PHASE-4-PLAN step 4.1, D-073).
// Pure: the Phase 1 engines on fixtures/golden/reference.json (the inventory scripts/stack/seed.ts stores) and
// config/stack/, at the seed's pinned "now", with no decisions and no database. The seeded org shows the same
// figures until someone records a decision there (tests/integration/stack-seed.test.ts checks the store agrees).
import {
  compileConfig,
  formatMoney,
  orphans,
  overlap,
  previewImport,
  recordDecision,
  renewalCalendar,
  renewalStatuses,
  scenario,
  shelfwareAll,
} from '@/lib/stack';
import { readFileSync } from 'node:fs';
import { loadRawConfig, loadReference } from './cases';
import { DEMO_AS_OF, DEMO_DECISION, DEMO_EMAIL, DEMO_SCENARIO } from './demo-constants';

const ref = loadReference();
// The people as the seed stores them: two take a demo user's email (D-068). Only the import preview reads emails.
const inv = { ...ref, people: ref.people.map((p) => ({ ...p, email: DEMO_EMAIL[p.id] ?? p.email })) };
const cfg = compileConfig(loadRawConfig());
const now = DEMO_AS_OF;
const name = (id: string) => inv.tools.find((t) => t.id === id)?.product ?? id;
const person = (id: string | null) => (id === null ? 'no owner' : (inv.people.find((p) => p.id === id)?.name ?? id));
const out: string[] = [];
const line = (s: string) => out.push(s);

line(`stack:demo-numbers: reference inventory (PRD 4.3), now ${now}, no decisions, illustrative rules in config/stack/`);
line(`tools: ${inv.tools.length} (${inv.tools.filter((t) => t.status === 'active').length} active, ${inv.tools.filter((t) => t.status === 'retired').length} retired); people: ${inv.people.length}; integrations: ${inv.integrations.length}`);

const ov = overlap(inv.tools, cfg.taxonomy);
line(`overlap: ${ov.findings.length} capabilities, ${ov.distinctToolIds.length} distinct tools, ${formatMoney(ov.distinctCostCents)}`);
for (const f of ov.findings) line(`  ${f.capability}: ${f.toolIds.map(name).join(', ')} · ${formatMoney(f.costCents)}`);

const shelf = shelfwareAll(inv.tools, cfg.shelfware).filter((r) => r.status === 'flagged');
const idle = shelf.reduce((sum, r) => sum + (r.idleCostCents ?? 0), 0);
line(`shelfware: ${shelf.length} flagged, ${formatMoney(idle)} idle seats`);
for (const r of shelf) line(`  ${name(r.toolId)}: ${r.reasons.join(', ')} · ${r.unusedSeats} unused seats · ${formatMoney(r.idleCostCents ?? 0)}`);

const statuses = renewalStatuses(inv.tools, [], cfg, now);
const risk = statuses.filter((r) => r.status === 'at_risk' || r.status === 'missed');
line(`renewal: ${risk.length} at risk or missed`);
for (const r of statuses) line(`  ${name(r.toolId)}: ${r.status} · renews ${r.renewalDate} · notice deadline ${r.deadline} · ${r.businessDaysLeft ?? '—'} business days left`);

const orph = orphans(inv.tools, inv.people);
line(`orphans: ${orph.length}`);
for (const o of orph) line(`  ${name(o.toolId)}: ${o.code} (owner: ${person(inv.tools.find((t) => t.id === o.toolId)!.ownerId)})`);

const cal = renewalCalendar(inv.tools, [], cfg, now);
line(`calendar: active tools renewing up to ${cal.horizonEnd}: ${formatMoney(cal.totalCents)}`);
for (const m of cal.months) line(`  ${m.month} · ${formatMoney(m.totalCents)} · ${m.toolIds.map(name).join(', ')}`);

const sc = scenario(inv, DEMO_SCENARIO, cfg, now);
if (!sc.result) throw new Error(`scenario refused: ${JSON.stringify(sc.errors)}`);
const label = new Map(inv.integrations.map((i) => [i.id, `${name(i.from)} → ${name(i.to)} (${i.label})`]));
line(`scenario remove=${DEMO_SCENARIO.join(',')}: run-rate ${formatMoney(sc.result.annualRunRateCents)}, avoidable ${formatMoney(sc.result.avoidableCents)}, locked in ${formatMoney(sc.result.lockedInCents)}`);
line(`  broken: ${sc.result.broken.map((id) => label.get(id) ?? id).join('; ') || 'none'}`);
line(`  retired with: ${sc.result.retiredWith.join(', ') || 'none'}; capability gaps: ${sc.result.capabilityGaps.join(', ') || 'none'}; overlaps after: ${sc.result.overlapsAfter.join(', ') || 'none'}`);

// The IM file (PRD 11.2) previewed in the seeded org, against its stored tools, as the import page does (D-052).
const im = (JSON.parse(readFileSync('fixtures/golden/import.json', 'utf8')) as { file: string }).file;
const pv = previewImport(im, cfg.taxonomy, inv.people, inv.tools).summary;
const fresh = previewImport(im, cfg.taxonomy, ref.people).summary;
line(`import IM file in an org with no tools (IM-10): ${fresh.dataRows} data rows · ${fresh.withErrors} with errors · ${fresh.warnings} warnings · ${fresh.ok} would be added`);
line(`import IM file in the seeded org: ${pv.dataRows} data rows · ${pv.withErrors} with errors · ${pv.warnings} warnings · ${pv.ok} would be added · commit ${pv.commitAllowed ? 'allowed' : 'blocked'}`);

// The demo's one decision (docs/DEMO.md step 7): the tool's owner, a member, decides on its current renewal date.
const decided = inv.tools.find((t) => t.id === DEMO_DECISION.toolId)!;
const d = recordDecision([], { toolId: decided.id, renewalDate: decided.contract.renewalDate, kind: DEMO_DECISION.kind, reason: DEMO_DECISION.reason }, { personId: decided.ownerId, role: 'member' }, inv.tools, now);
const after = renewalStatuses(inv.tools, d.entry ? [d.entry] : [], cfg, now);
line(`after ${person(decided.ownerId)} records "${DEMO_DECISION.kind}" on ${name(decided.id)}: ${d.code}, ${name(decided.id)} ${after.find((r) => r.toolId === decided.id)!.status}, ${after.filter((r) => r.status === 'at_risk' || r.status === 'missed').length} at risk or missed`);

console.log(out.join('\n'));
