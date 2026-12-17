import { requireOrg } from '@/core/authz/guards';
import { renewalStatus } from '@/lib/stack';
import { stackView } from '@/app/stack/store';
import { Money, StackPage, StatusPill, ToolLink, namesOf } from '../ui';

export const metadata = { title: 'Inventory · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// The inventory (PHASE-3-PLAN 3.3): every tool, active and retired, with its renewal status from the engine.
export default async function StackInventory({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const s = await stackView(ctx);
  const n = namesOf(s);
  const { tools } = s.inventory;

  return (
    <StackPage ctx={ctx} s={s} current="tools" title="Inventory">
      {tools.length === 0 ? <p>No tools yet.</p> : (
        <div className="stk-scroll">
          <table className="stk-rows">
            <caption>{tools.length} tool(s), active and retired, by name.</caption>
            <thead><tr><th scope="col">Tool</th><th scope="col">Vendor</th><th scope="col">Owner</th><th scope="col">Renewal</th><th scope="col">Renews</th><th scope="col" className="stk-num">Annual cost</th></tr></thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t.id}>
                  <td><ToolLink slug={ctx.slug} id={t.id} name={t.product} /></td>
                  <td data-label="Vendor">{t.vendor}</td>
                  <td data-label="Owner">{n.person(t.ownerId)}</td>
                  <td data-label="Renewal"><StatusPill status={renewalStatus(t, s.decisions, s.cfg, s.now).status} /></td>
                  <td data-label="Renews"><time>{t.contract.renewalDate}</time></td>
                  <td data-label="Annual cost" className="stk-num"><Money cents={t.contract.annualCostCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </StackPage>
  );
}
