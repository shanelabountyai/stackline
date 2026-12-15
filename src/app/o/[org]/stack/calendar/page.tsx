import { requireOrg } from '@/core/authz/guards';
import { renewalCalendar } from '@/lib/stack';
import { stackView } from '@/app/stack/store';
import { Money, StackPage, StatusPill, ToolLink, namesOf } from '../ui';

export const metadata = { title: 'Renewal calendar · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// The renewal calendar by month (PHASE-3-PLAN 3.5, PRD 9.1). Entries, months and totals are the engine's.
export default async function StackCalendar({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const s = await stackView(ctx);
  const n = namesOf(s);
  const cal = renewalCalendar(s.inventory.tools, s.decisions, s.cfg, s.now);

  return (
    <StackPage ctx={ctx} s={s} current="calendar" title="Renewal calendar">
      <p>
        Active tools renewing up to <time>{cal.horizonEnd}</time>: <Money cents={cal.totalCents} /> of annual cost.
      </p>
      {cal.months.length === 0 && <p>No active tool renews inside the horizon.</p>}
      {cal.months.map((m) => (
        <section key={m.month} data-month={m.month}>
          <h2>{m.month} · <Money cents={m.totalCents} /></h2>
          <div className="stk-scroll">
            <table className="stk-rows" aria-label={`Renewals in ${m.month}`}>
              <thead><tr><th scope="col">Tool</th><th scope="col">Status</th><th scope="col">Renews</th><th scope="col">Notice deadline</th><th scope="col" className="stk-num">Annual cost</th></tr></thead>
              <tbody>
                {cal.entries.filter((e) => e.renewalDate.startsWith(m.month)).map((e) => (
                  <tr key={e.toolId}>
                    <td><ToolLink slug={ctx.slug} id={e.toolId} name={n.tool(e.toolId)} /></td>
                    <td data-label="Status"><StatusPill status={e.status} /></td>
                    <td data-label="Renews"><time>{e.renewalDate}</time></td>
                    <td data-label="Notice deadline"><time>{e.deadline}</time></td>
                    <td data-label="Annual cost" className="stk-num"><Money cents={e.annualCostCents} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </StackPage>
  );
}
