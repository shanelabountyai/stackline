import { requireOrg } from '@/core/authz/guards';
import { OPTIONAL_COLUMNS, REQUIRED_COLUMNS } from '@/lib/stack';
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
      <p className="stk-note">
        Required columns: {REQUIRED_COLUMNS.join(', ')}. Optional: {OPTIONAL_COLUMNS.join(', ')}. Separate several capabilities with a semicolon.
      </p>
      <ImportForm slug={ctx.slug} preview={previewImport.bind(null, ctx.slug)} commit={commitImport.bind(null, ctx.slug)} />
    </StackPage>
  );
}
