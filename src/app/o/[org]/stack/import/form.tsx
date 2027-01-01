'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { importCodeText } from '@/app/stack/import-help';
import type { CategoriseResult, ImportIssue, ImportPreview } from '@/lib/stack';
import { Money, ToolLink, words } from '../ui';

type Suggestions = Record<string, CategoriseResult>;
type Result = { error?: string; notice?: string; preview?: ImportPreview; suggestions?: Suggestions; slugs?: string[] };
type Action = (input: { csv: string }) => Promise<Result>;

/** Not a <form action>: React resets a form after its action, and the CSV must survive from preview to commit. */
export function ImportForm({ slug, preview, commit }: { slug: string; preview: Action; commit: Action }) {
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  // Any change to the text drops the preview, so a commit is only ever offered for what was previewed.
  const edit = (text: string) => {
    setCsv(text);
    setResult(null);
  };
  const run = (action: Action) => start(async () => setResult(await action({ csv })));
  const p = result?.preview;
  const done = !!result?.slugs;
  // Review 2026-12-15, item 10 (WCAG 4.1.3, D-094): the preview's result is announced by an always-present polite live
  // region. Not role="status": the commit notice below is the page's one status, and e2e/stack-flow.spec.ts finds it by
  // that role. Its wording differs from the visible summary line so a text search finds each once.
  const announced = pending
    ? 'Checking…'
    : p && !result?.notice && !result?.error
      ? `Preview: ${p.summary.dataRows} data rows, ${p.summary.withErrors} with errors, ${p.summary.warnings} warnings, ${p.summary.ok} would be added.${p.fileErrors.length ? ` ${p.fileErrors.length} file error(s).` : ''}`
      : '';
  const blocked = !p ? 'Preview the file first.' : done ? 'Already imported.' : p.summary.commitAllowed ? null : p.fileErrors.length ? 'Fix the file errors first.' : p.summary.dataRows === 0 ? 'The file has no data rows.' : 'Fix every row with an error first.';

  return (
    <>
      <section className="stk-panel" aria-label="CSV">
        <label>
          Upload a CSV file{' '}
          <input type="file" accept=".csv,text/csv" disabled={pending} onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) edit(await file.text());
          }} />
        </label>
        <label>Or paste CSV text<textarea className="stk-doc" rows={10} value={csv} disabled={pending} maxLength={1_000_000} onChange={(e) => edit(e.target.value)} /></label>
        <p className="stk-head">
          <button type="button" disabled={pending || !csv.trim()} onClick={() => run(preview)}>Preview</button>
          <button type="button" className="stk-primary" disabled={pending || blocked !== null} aria-describedby="commit-why" onClick={() => run(commit)}>Commit import</button>
          <span id="commit-why" className="stk-note">{blocked ?? `Will add ${p!.summary.ok} tool(s).`}</span>
        </p>
        <p id="import-live" className="stk-sr" aria-live="polite" aria-atomic="true">{announced}</p>
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.notice && <p role="status">{result.notice}</p>}
        {result?.slugs && (
          <ul className="stk-index">
            {result.slugs.map((id) => <li key={id}><ToolLink slug={slug} id={id} name={id} /></li>)}
          </ul>
        )}
      </section>
      {p && <Preview slug={slug} p={p} suggestions={result?.suggestions ?? {}} />}
    </>
  );
}

function Issue({ slug, issue, bad, suggested }: { slug: string; issue: ImportIssue; bad: boolean; suggested?: CategoriseResult }) {
  return (
    <li>
      <span className={`stk-chip${bad ? ' stk-code-bad' : ''}`}>{bad ? 'error' : 'warning'}</span> {importCodeText(issue.code)} <code>{issue.code}</code>
      {issue.column && <> in <code>{issue.column}</code></>}
      {issue.piece && ` (“${issue.piece}”)`}
      {issue.ofLine !== undefined && ` (same tool as line ${issue.ofLine})`}
      {suggested && <> · suggestion: <code>{suggested.capability}</code> <span className="stk-chip">{words(suggested.source)}</span></>}
      {issue.toolId && <> (already in the <Link href={`/o/${slug}/stack/tools/${issue.toolId}`}>inventory</Link>)</>}
    </li>
  );
}

function Preview({ slug, p, suggestions }: { slug: string; p: ImportPreview; suggestions: Suggestions }) {
  const s = p.summary;
  return (
    <section aria-labelledby="preview">
      <h2 id="preview">Preview</h2>
      <p>{s.dataRows} data rows · {s.withErrors} with errors · {s.warnings} warnings · {s.ok} would be added</p>
      {p.fileErrors.map((f) => <p key={f.code} role="alert">File error: {importCodeText(f.code)} <code>{f.code}</code> {f.columns?.join(', ')}{f.line !== undefined && ` (line ${f.line})`}</p>)}
      {p.fileWarnings.map((f) => <p key={f.code} className="stk-note">File warning: {importCodeText(f.code)} <code>{f.code}</code> {f.columns?.join(', ')}</p>)}
      {Object.keys(suggestions).length > 0 && <p className="stk-note">Suggestions change nothing. To accept one, put its id in the CSV and preview again.</p>}
      {p.rows.length > 0 && (
        <div className="stk-scroll">
          <table className="stk-rows">
            <thead>
              <tr><th scope="col">Line</th><th scope="col">Tool</th><th scope="col">Renewal</th><th scope="col" className="stk-num">Annual cost</th><th scope="col">Problems</th></tr>
            </thead>
            <tbody>
              {p.rows.map((r) => (
                <tr key={r.line} data-severity={r.errors.length ? 'error' : r.warnings.length ? 'warning' : undefined}>
                  <td>Line {r.line}: {words(r.status)}</td>
                  <td data-label="Tool">{r.tool ? `${r.tool.product} (${r.tool.vendor})` : '—'}</td>
                  <td data-label="Renewal">{r.tool ? <time>{r.tool.renewalDate}</time> : '—'}</td>
                  <td data-label="Annual cost" className="stk-num"><Money cents={r.tool?.annualCostCents ?? null} /></td>
                  <td data-label="Problems">
                    {r.errors.length + r.warnings.length === 0 ? 'none' : (
                      <ul className="stk-kinds">
                        {r.errors.map((e, i) => <Issue key={`e${i}`} slug={slug} issue={e} bad suggested={e.piece === undefined ? undefined : suggestions[e.piece]} />)}
                        {r.warnings.map((w, i) => <Issue key={`w${i}`} slug={slug} issue={w} bad={false} />)}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
