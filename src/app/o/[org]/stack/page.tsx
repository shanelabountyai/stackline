import { requireOrg } from '@/core/authz/guards';
import { orphans, overlap, renewalStatuses, shelfwareAll } from '@/lib/stack';
import { stackView } from '@/app/stack/store';
import { Money, StackPage, StatusPill, ToolLink, namesOf, words } from './ui';

export const metadata = { title: 'Stack dashboard · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// The dashboard (PHASE-3-PLAN 3.2): the four finding families with counts. Every number is an engine's output.
export default async function StackDashboard({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org);
  const s = await stackView(ctx);
  const n = namesOf(s);
  const { tools, people } = s.inventory;
  const ov = overlap(tools, s.cfg.taxonomy);
  const shelf = shelfwareAll(tools, s.cfg.shelfware).filter((r) => r.status === 'flagged');
  const risk = renewalStatuses(tools, s.decisions, s.cfg, s.now).filter((r) => r.status === 'at_risk' || r.status === 'missed');
  const orph = orphans(tools, people);
  const idle = shelf.reduce((sum, r) => sum + (r.idleCostCents ?? 0), 0);
  const cap = (id: string) => s.cfg.taxonomy.byId.get(id)?.name ?? id;
  const tool = (id: string) => <ToolLink slug={ctx.slug} id={id} name={n.tool(id)} />;

  return (
    <StackPage ctx={ctx} s={s} current="" title="Stack dashboard">
      <ul className="stk-tiles" aria-label="Finding counts">
        <li><a href="#overlap" data-count="overlap"><span className="stk-tile-n">{ov.findings.length}</span>overlapping capabilities · <Money cents={ov.distinctCostCents} /></a></li>
        <li><a href="#shelfware" data-count="shelfware"><span className="stk-tile-n">{shelf.length}</span>shelfware flags · <Money cents={idle} /> idle seats</a></li>
        <li><a href="#renewal" data-count="renewal"><span className="stk-tile-n">{risk.length}</span>renewals at risk or missed</a></li>
        <li><a href="#orphans" data-count="orphans"><span className="stk-tile-n">{orph.length}</span>orphaned tools</a></li>
      </ul>

      <h2 id="overlap">Overlap</h2>
      {ov.findings.length === 0 ? <p>No capability has two or more active tools.</p> : (
        <div className="stk-scroll">
          <table className="stk-rows">
            <caption>Capabilities held by two or more active tools. Cost is the sum of those tools&rsquo; annual cost.</caption>
            <thead><tr><th scope="col">Capability</th><th scope="col">Tools</th><th scope="col" className="stk-num">Annual cost</th></tr></thead>
            <tbody>
              {ov.findings.map((f) => (
                <tr key={f.capability}>
                  <td>{cap(f.capability)}</td>
                  <td data-label="Tools">{f.toolIds.map((id, i) => <span key={id}>{i > 0 && ', '}{tool(id)}</span>)}</td>
                  <td data-label="Annual cost" className="stk-num"><Money cents={f.costCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 id="shelfware">Shelfware</h2>
      {shelf.length === 0 ? <p>No per-seat tool is over a shelfware threshold.</p> : (
        <div className="stk-scroll">
          <table className="stk-rows">
            <caption>Idle cost is an estimate at the average seat price, not a quote or a saving.</caption>
            <thead><tr><th scope="col">Tool</th><th scope="col">Status</th><th scope="col">Reasons</th><th scope="col" className="stk-num">Unused seats</th><th scope="col" className="stk-num">Idle cost</th></tr></thead>
            <tbody>
              {shelf.map((r) => (
                <tr key={r.toolId}>
                  <td>{tool(r.toolId)}</td>
                  <td data-label="Status"><StatusPill status={r.status} /></td>
                  <td data-label="Reasons">{r.reasons.map(words).join(', ')}</td>
                  <td data-label="Unused seats" className="stk-num">{r.unusedSeats ?? '—'}</td>
                  <td data-label="Idle cost" className="stk-num"><Money cents={r.idleCostCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 id="renewal">Renewal risk</h2>
      {risk.length === 0 ? <p>No undecided renewal is inside the risk window or past its notice deadline.</p> : (
        <div className="stk-scroll">
          <table className="stk-rows">
            <caption>Undecided renewals inside the risk window, or past their notice deadline.</caption>
            <thead><tr><th scope="col">Tool</th><th scope="col">Status</th><th scope="col">Notice deadline</th><th scope="col">Renews</th><th scope="col" className="stk-num">Business days left</th></tr></thead>
            <tbody>
              {risk.map((r) => (
                <tr key={r.toolId}>
                  <td>{tool(r.toolId)}</td>
                  <td data-label="Status"><StatusPill status={r.status} /></td>
                  <td data-label="Notice deadline"><time>{r.deadline}</time></td>
                  <td data-label="Renews"><time>{r.renewalDate}</time></td>
                  <td data-label="Business days left" className="stk-num">{r.businessDaysLeft ?? 'none'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 id="orphans">Orphans</h2>
      {orph.length === 0 ? <p>Every active tool has an active owner.</p> : (
        <div className="stk-scroll">
          <table className="stk-rows">
            <caption>Active tools with no active owner.</caption>
            <thead><tr><th scope="col">Tool</th><th scope="col">Finding</th><th scope="col">Owner on record</th></tr></thead>
            <tbody>
              {orph.map((o) => (
                <tr key={o.toolId}>
                  <td>{tool(o.toolId)}</td>
                  <td data-label="Finding"><StatusPill status={o.code} /></td>
                  <td data-label="Owner on record">{n.person(tools.find((t) => t.id === o.toolId)!.ownerId)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </StackPage>
  );
}
