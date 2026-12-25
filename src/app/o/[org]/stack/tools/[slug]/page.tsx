import { notFound } from 'next/navigation';
import { requireOrg } from '@/core/authz/guards';
import { can } from '@/core/authz/permissions';
import { ActionForm } from '@/core/ui/action-form';
import { DECISION_KINDS, MAX_NAME_LENGTH, MIN_REASON_LENGTH, currentDecision, formatMoney, mayDecide, orphanCode, overlap, renewalBrief, renewalStatus, shelfware } from '@/lib/stack';
import { assistModel } from '@/app/stack/assist';
import { stackView, viewerActor } from '@/app/stack/store';
import { editTool, recordDecision } from '../../actions';
import { Money, StackPage, StatusPill, namesOf, words } from '../../ui';
import { EditToolForm } from './forms';

export const metadata = { title: 'Tool · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// The tool page (PHASE-3-PLAN 3.3, brief 4): facts, findings, renewal status, the decision trail, and the two forms.
// Every status and date is an engine's output; the forms' answers come from the store, which re-checks everything.
export default async function StackToolPage({ params }: { params: Promise<{ org: string; slug: string }> }) {
  const ctx = await requireOrg((await params).org);
  const p = await params;
  const [s, actor] = await Promise.all([stackView(ctx), viewerActor(ctx)]);
  const t = s.inventory.tools.find((x) => x.id === p.slug);
  if (!t) notFound();
  const rowId = s.toolRowId.get(t.id)!;
  const n = namesOf(s);
  const cap = (id: string) => s.cfg.taxonomy.byId.get(id)?.name ?? id;

  const renewal = renewalStatus(t, s.decisions, s.cfg, s.now);
  const current = currentDecision(s.decisions, t.id, t.contract.renewalDate);
  const live = t.status === 'active'; // PRD 4.3: a retired tool takes part in no finding and no deadline (review item 9)
  const shelf = live ? shelfware(t, s.cfg.shelfware) : null;
  const orphan = t.status === 'active' ? orphanCode(t, s.inventory.people) : null;
  const overlaps = overlap(s.inventory.tools, s.cfg.taxonomy).findings.filter((f) => f.toolIds.includes(t.id));
  const trail = s.decisions.filter((d) => d.toolId === t.id).reverse();
  const supersededBy = new Map(s.decisions.filter((d) => d.supersedes !== null).map((d) => [d.supersedes!, d.seq]));
  const canDecide = t.status === 'active' && mayDecide(actor, t);
  const canEdit = can(ctx.role, 'org.update');

  const model = t.status === 'active' ? assistModel(s.cfg) : null;
  const brief = model && renewalBrief(s.inventory, s.decisions, t.id, s.cfg, model, s.now);

  const decideForm = canDecide ? (
    <section className="stk-panel" aria-labelledby="decide">
      <h2 id="decide">Record a decision</h2>
      <p className="stk-note">For the renewal on <time>{t.contract.renewalDate}</time>. A new decision supersedes the current one; nothing is edited.</p>
      <ActionForm action={recordDecision.bind(null, ctx.slug)}>
        <input type="hidden" name="toolId" value={rowId} />
        <input type="hidden" name="renewalDate" value={t.contract.renewalDate} />
        <fieldset>
          <legend>Decision</legend>
          <ul className="stk-kinds">
            {DECISION_KINDS.map((k) => (
              <li key={k}><label className={k === 'cut' ? 'stk-code-bad' : undefined}><input type="radio" name="kind" value={k} required /> {k}</label></li>
            ))}
          </ul>
        </fieldset>
        <label>Reason (at least {MIN_REASON_LENGTH} characters)<textarea name="reason" rows={3} required minLength={MIN_REASON_LENGTH} maxLength={2000} /></label>
        <button type="submit" className="stk-primary">Record decision</button>
      </ActionForm>
    </section>
  ) : (
    <p className="stk-note">{t.status === 'retired' ? 'This tool is retired; no decision can be recorded.' : 'Only the tool’s owner, an admin or the org owner may record a decision.'}</p>
  );

  return (
    <StackPage ctx={ctx} s={s} current="tools" title={t.product}>
      <p className="stk-head">
        <span>{t.vendor}</span>
        <StatusPill status={renewal.status} />
        {t.status === 'retired' && <span className="stk-chip">retired</span>}
      </p>
      <div className="stk-columns">
        <div>
          {brief && (
            <section className="stk-panel" aria-labelledby="brief">
              <h2 id="brief">Renewal brief draft <span className="stk-chip">{words(brief.source)}</span></h2>
              <pre className="stk-brief">{brief.text}</pre>
              <p className="stk-note">A draft to read. It records no decision.</p>
            </section>
          )}
          {decideForm}
          <h2 id="trail">Decision trail</h2>
          {trail.length === 0 ? <p>No decisions recorded.</p> : (
            <div className="stk-scroll">
              <table className="stk-rows">
                <caption>Decisions are never edited or deleted. Newest first.</caption>
                <thead><tr><th scope="col">Decision</th><th scope="col">Renewal</th><th scope="col">Reason</th><th scope="col">By</th><th scope="col">On</th></tr></thead>
                <tbody>
                  {trail.map((d) => {
                    const by = supersededBy.get(d.seq);
                    return (
                      <tr key={d.seq} className={by ? 'stk-muted' : undefined}>
                        <td>#{d.seq} {d.kind}{by ? ` · superseded by #${by}` : ''}</td>
                        <td data-label="Renewal"><time>{d.renewalDate}</time></td>
                        <td data-label="Reason">{d.reason}</td>
                        <td data-label="By">{d.actorPersonId ? n.person(d.actorPersonId) : 'no person on record'} ({d.actorRole})</td>
                        <td data-label="On"><time>{d.at}</time></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <section className="stk-panel" aria-labelledby="facts">
            <h2 id="facts">Facts</h2>
            <dl className="stk-facts">
              <dt>Owner</dt><dd>{n.person(t.ownerId)}</dd>
              <dt>Capabilities</dt><dd>{t.capabilities.length ? t.capabilities.map(cap).join(', ') : 'none'}</dd>
              <dt>Licence</dt><dd>{words(t.licenceModel)}</dd>
              <dt>Seats</dt><dd>{t.seats ? `${t.seats.purchased} purchased · ${t.seats.assigned} assigned · ${t.seats.active} active` : '—'}</dd>
              <dt>Annual cost</dt><dd><Money cents={t.contract.annualCostCents} /></dd>
              <dt>Renews</dt><dd><time>{t.contract.renewalDate}</time>{t.contract.autoRenew ? ' · auto-renews' : ' · does not auto-renew'}</dd>
              <dt>Notice</dt><dd>{t.contract.noticeDays} {t.contract.noticeBasis} days</dd>
              {live && <><dt>Notice deadline</dt><dd><time>{renewal.deadline}</time></dd></>}
              {live && <><dt>Business days left</dt><dd>{renewal.businessDaysLeft ?? 'none'}</dd></>}
              <dt>Current decision</dt><dd>{current ? `#${current.seq} ${current.kind}` : 'none'}</dd>
            </dl>
          </section>

          <section className="stk-panel" aria-labelledby="findings">
            <h2 id="findings">Findings</h2>
            {!shelf ? <p className="stk-note">Retired: no findings are computed for this tool.</p> : (
            <dl className="stk-facts">
              <dt>Shelfware</dt>
              <dd>
                <StatusPill status={shelf.status} />
                {shelf.skip && ` (${words(shelf.skip)})`}
                {shelf.reasons.length > 0 && ` · ${shelf.reasons.map(words).join(', ')} · ${shelf.unusedSeats} unused seats · `}
                {shelf.reasons.length > 0 && <><Money cents={shelf.idleCostCents} /> idle (estimate)</>}
              </dd>
              <dt>Orphan</dt><dd>{orphan ? <StatusPill status={orphan} /> : 'no'}</dd>
              <dt>Overlap</dt>
              <dd>{overlaps.length ? overlaps.map((f) => `${cap(f.capability)} (${f.toolIds.length} tools)`).join(', ') : 'none'}</dd>
            </dl>
            )}
          </section>
        </div>
      </div>

      {canEdit && (
        <section className="stk-panel" aria-labelledby="edit">
          <h2 id="edit">Edit tool</h2>
          <EditToolForm action={editTool.bind(null, ctx.slug)}>
            <input type="hidden" name="toolId" value={rowId} />
            <label>Vendor <input name="vendor" defaultValue={t.vendor} required maxLength={MAX_NAME_LENGTH} /></label>{' '}
            <label>Product <input name="product" defaultValue={t.product} required maxLength={MAX_NAME_LENGTH} /></label>{' '}
            <label>Owner{' '}
              <select name="ownerId" defaultValue={t.ownerId ?? ''}>
                <option value="">no owner</option>
                {s.inventory.people.map((x) => <option key={x.id} value={x.id}>{x.name}{x.active ? '' : ' (inactive)'}</option>)}
              </select>
            </label>{' '}
            <label>Status{' '}
              <select name="retired" defaultValue={t.status === 'retired' ? 'yes' : 'no'}>
                <option value="no">active</option>
                <option value="yes">retired</option>
              </select>
            </label>
            <fieldset>
              <legend>Capabilities</legend>
              <ul className="stk-index">
                {s.cfg.taxonomy.capabilities.map((c) => (
                  <li key={c.id}><label><input type="checkbox" name="capabilities[]" value={c.id} defaultChecked={t.capabilities.includes(c.id)} /> {c.name}</label></li>
                ))}
              </ul>
            </fieldset>
            <label>Licence{' '}
              <select name="licenceModel" defaultValue={t.licenceModel}>
                <option value="per_seat">per seat</option>
                <option value="flat">flat</option>
              </select>
            </label>{' '}
            <label>Seats purchased <input name="seatsPurchased" inputMode="numeric" className="stk-short" defaultValue={t.seats?.purchased ?? ''} /></label>{' '}
            <label>assigned <input name="seatsAssigned" inputMode="numeric" className="stk-short" defaultValue={t.seats?.assigned ?? ''} /></label>{' '}
            <label>active <input name="seatsActive" inputMode="numeric" className="stk-short" defaultValue={t.seats?.active ?? ''} /></label>
            <br />
            <label>Renewal date <input type="date" name="renewalDate" defaultValue={t.contract.renewalDate} required /></label>{' '}
            <label>Notice days <input name="noticeDays" inputMode="numeric" className="stk-short" defaultValue={t.contract.noticeDays} required /></label>{' '}
            <label>Notice basis{' '}
              <select name="noticeBasis" defaultValue={t.contract.noticeBasis}>
                <option value="calendar">calendar days</option>
                <option value="business">business days</option>
              </select>
            </label>{' '}
            <label>Auto-renews{' '}
              <select name="autoRenew" defaultValue={t.contract.autoRenew ? 'yes' : 'no'}>
                <option value="yes">yes</option>
                <option value="no">no</option>
              </select>
            </label>{' '}
            <label>Annual cost <input name="annualCost" defaultValue={formatMoney(t.contract.annualCostCents)} required maxLength={40} /></label>
            <br />
            <button type="submit" className="stk-primary">Save tool</button>
          </EditToolForm>
        </section>
      )}
    </StackPage>
  );
}
