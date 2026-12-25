import { Fragment } from 'react';
import { requireOrg } from '@/core/authz/guards';
import { COLUMN_HELP, IMPORT_SAMPLE_PATH } from '@/app/stack/import-help';
import { stackView } from '@/app/stack/store';
import { commitImport, previewImport } from '../actions';
import { StackPage } from '../ui';
import { ImportForm } from './form';

export const metadata = { title: 'Import · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// CSV import (PHASE-3-PLAN 3.4): paste or upload, preview, commit only when the preview allows it. The server re-runs
// the preview on commit, so the disabled button here is a convenience, not the control (D-026).
export default async function StackImportPage({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org, 'org.update');
  const s = await stackView(ctx);
  return (
    <StackPage ctx={ctx} s={s} current="import" title="Import">
      <p>Preview writes nothing. A commit imports every row or none.</p>
      {/* Review 2026-12-15, item 11 (D-093): accepted values, the capability ids, and a sample file. */}
      <section className="stk-panel" aria-labelledby="accepted">
        <h2 id="accepted">What the file may contain</h2>
        <p>
          Line 1 names the columns, in any order; case does not matter and a space counts as an underscore (<code>Owner Email</code> is <code>owner_email</code>).{' '}
          <a href={IMPORT_SAMPLE_PATH} download>Download a sample CSV</a> (synthetic: invented tools, example.com addresses). It is the file from the demo and has
          deliberate mistakes, so its preview shows most kinds of problem.
        </p>
        <details>
          <summary>Accepted values, column by column</summary>
          <dl className="stk-facts">
            {COLUMN_HELP.map((h) => (
              <Fragment key={h.columns[0]}>
                <dt>{h.columns.map((c, i) => <span key={c}>{i > 0 && ', '}<code>{c}</code></span>)}</dt>
                <dd>{h.required ? 'Required. ' : 'Optional. '}{h.accepted}</dd>
              </Fragment>
            ))}
          </dl>
        </details>
        <details>
          <summary>Capability ids ({s.cfg.taxonomy.capabilities.length}, from this org’s taxonomy)</summary>
          <ul className="stk-kinds">
            {s.cfg.taxonomy.capabilities.map((c) => (
              <li key={c.id}><code>{c.id}</code> {c.name}{c.aliases.length > 0 && <span className="stk-note"> · also: {c.aliases.join(', ')}</span>}</li>
            ))}
          </ul>
        </details>
      </section>
      <ImportForm slug={ctx.slug} preview={previewImport.bind(null, ctx.slug)} commit={commitImport.bind(null, ctx.slug)} />
    </StackPage>
  );
}
