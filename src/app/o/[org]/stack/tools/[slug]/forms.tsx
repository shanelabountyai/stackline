'use client';
import { ActionForm } from '@/core/ui/action-form';

/** The edit form posts "no owner" as an empty select; ownerId is an optional row id, so an empty one is left out. */
export function EditToolForm({ action, children }: { action: (form: FormData) => Promise<unknown>; children: React.ReactNode }) {
  return (
    <ActionForm
      action={(form) => {
        if (!form.get('ownerId')) form.delete('ownerId');
        return action(form);
      }}
    >
      {children}
    </ActionForm>
  );
}
