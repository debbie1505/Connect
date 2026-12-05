"use client";

import { useActionState } from "react";
import { Alert, inputClass } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { deleteAccount } from "@/lib/account-actions";

/** Settings → Account: delete everything, after typing "delete". */
export function DeleteAccount() {
  const [state, action] = useActionState(deleteAccount, null);
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center font-medium text-danger-ink [&::-webkit-details-marker]:hidden">
        Delete my account
      </summary>
      <form action={action} className="mt-3 flex max-w-xl flex-col gap-3 rounded-lg border border-line p-4">
        <p className="text-sm">
          This permanently deletes your account, contacts, asks, history and settings. It can&apos;t be undone. Download your
          data first if you want a copy.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirm-delete" className="label">
            Type &ldquo;delete&rdquo; to confirm
          </label>
          <input id="confirm-delete" name="confirm" autoComplete="off" required className={`${inputClass} max-w-60`} />
        </div>
        {state?.error && <Alert tone="error">{state.error}</Alert>}
        <div>
          <SubmitButton pendingLabel="Deleting…" className="btn border-danger-ink text-danger-ink">
            Delete my account for good
          </SubmitButton>
        </div>
      </form>
    </details>
  );
}
