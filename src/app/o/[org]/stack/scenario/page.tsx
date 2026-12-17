import Link from 'next/link';
import { requireOrg } from '@/core/authz/guards';
import { activeTools, scenario } from '@/lib/stack';
import { stackView } from '@/app/stack/store';
import { Money, StackPage, ToolLink, namesOf, words } from '../ui';

export const metadata = { title: 'Consolidation scenario · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// The consolidation scenario (PHASE-3-PLAN 3.5, PRD 9.2). A GET form: the picked tools live in the query string and
// nothing is saved. Every figure and list is the engine's.
export default async function StackScenario({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ remove?: string | string[] }> }) {
  const ctx = await requireOrg((await params).org);
  const s = await stackView(ctx);
  const n = namesOf(s);
  const picked = [(await searchParams).remove ?? []].flat();
  const { errors, result } = scenario(s.inventory, picked, s.cfg, s.now);
  const integration = new Map(s.inventory.integrations.map((i) => [i.id, `${n.tool(i.from)} → ${n.tool(i.to)} (${i.label})`]));
  const cap = (id: string) => s.cfg.taxonomy.byId.get(id)?.name ?? id;
  const list = (ids: string[], name: (id: string) => string) =>
    ids.length === 0 ? 'none' : <ul>{ids.map((id) => <li key={id}>{name(id)}</li>)}</ul>;
  const link = (id: string) => integration.get(id) ?? id;

  return (
    <StackPage ctx={ctx} s={s} current="scenario" title="Consolidation scenario">
      <p className="stk-note">Pick the tools to remove. Nothing is saved: the choice lives in this page&rsquo;s address.</p>
      {/* keyed so the checkboxes follow the address after "Clear" */}
      <form key={picked.join()} method="get" className="stk-panel">
        <fieldset>
          <legend>Tools to remove</legend>
          <ul className="stk-index">
            {activeTools(s.inventory.tools).map((t) => (
              <li key={t.id}><label><input type="checkbox" name="remove" value={t.id} defaultChecked={picked.includes(t.id)} /> {t.product}</label></li>
            ))}
          </ul>
        </fieldset>
        <button type="submit" className="stk-primary">Run scenario</button> <Link href={`/o/${ctx.slug}/stack/scenario`}>Clear</Link>
      </form>

      {errors.length > 0 && (
        <p role="alert">No result: {errors.map((e) => `${e.toolId} is ${words(e.code).toLowerCase()}`).join(', ')}.</p>
      )}
      {result && picked.length > 0 && (
        <section className="stk-panel" aria-labelledby="result">
          <h2 id="result">Removing {picked.map((id, i) => <span key={id}>{i > 0 && ', '}<ToolLink slug={ctx.slug} id={id} name={n.tool(id)} /></span>)}</h2>
          <dl className="stk-facts">
            <dt>Annual run-rate removed</dt><dd data-out="runRate"><Money cents={result.annualRunRateCents} /></dd>
            <dt>Avoidable (notice can still be given)</dt><dd data-out="avoidable"><Money cents={result.avoidableCents} /></dd>
            <dt>Locked in (notice deadline passed)</dt><dd data-out="lockedIn"><Money cents={result.lockedInCents} /></dd>
            <dt>Integrations broken</dt><dd data-out="broken">{list(result.broken, link)}</dd>
            <dt>Integrations retired with them</dt><dd data-out="retiredWith">{list(result.retiredWith, link)}</dd>
            <dt>Capability gaps</dt><dd data-out="gaps">{list(result.capabilityGaps, cap)}</dd>
            <dt>Overlaps remaining</dt><dd data-out="overlapsAfter">{list(result.overlapsAfter, cap)}</dd>
          </dl>
          <p className="stk-note">Arithmetic on the inventory, not a forecast: no proration, no termination fee, no cost of moving to the tool that stays.</p>
        </section>
      )}
    </StackPage>
  );
}
