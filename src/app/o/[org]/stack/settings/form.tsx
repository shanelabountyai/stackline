'use client';
import { ActionForm } from '@/core/ui/action-form';

/** The action takes the document as text, so the chosen file is read here and posted as `doc` (D-061's shape). */
export function UploadForm({ action, children }: { action: (form: FormData) => Promise<unknown>; children: React.ReactNode }) {
  return (
    <ActionForm
      action={async (form) => {
        const file = form.get('file') as File;
        form.delete('file');
        form.set('doc', await file.text());
        return action(form);
      }}
    >
      {children}
    </ActionForm>
  );
}
