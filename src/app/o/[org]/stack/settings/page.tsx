import { requireOrg } from '@/core/authz/guards';
import { KINDS, stackView } from '@/app/stack/store';
import { saveConfigVersion } from '../actions';
import { StackPage } from '../ui';
import { UploadForm } from './form';

export const metadata = { title: 'Configuration · stackline' }; // review 2026-12-15, item 10: a title per page (WCAG 2.4.2)

// Configuration (PHASE-3-PLAN 3.6, decision 4): each current document with its version, replaced whole by uploading
// JSON. The store compiles it with the rest of the set and refuses it otherwise.
export default async function StackSettings({ params }: { params: Promise<{ org: string }> }) {
  const ctx = await requireOrg((await params).org, 'org.update');
  const s = await stackView(ctx);
  return (
    <StackPage ctx={ctx} s={s} current="settings" title="Configuration">
      <p>Upload a whole document to replace one. It is checked with the other four and saved as a new version.</p>
      <p className="stk-note">The assist (fake model and template, no provider) is off unless the keywords document has <code>&quot;assist&quot;: true</code>.</p>
      {KINDS.map((kind) => (
        <section key={kind} className="stk-panel" aria-labelledby={`cfg-${kind}`} data-kind={kind}>
          <h2 id={`cfg-${kind}`}>{kind}</h2>
          <p className="stk-note">{s.versions[kind] === 0 ? 'Version 0: the repository default.' : `Version ${s.versions[kind]}.`}</p>
          <details>
            <summary>Current {kind} document</summary>
            <pre tabIndex={0}>{JSON.stringify(s.raw[kind], null, 2)}</pre>
          </details>
          <UploadForm action={saveConfigVersion.bind(null, ctx.slug)}>
            <input type="hidden" name="kind" value={kind} />
            <p className="stk-head">
              <label>
                New {kind} document <input type="file" name="file" accept=".json,application/json" required />
              </label>
              <button type="submit">Save new version</button>
            </p>
          </UploadForm>
        </section>
      ))}
    </StackPage>
  );
}
