"use client";

import { useActionState, useEffect, useRef } from "react";
import { useNotify } from "@/components/feedback";
import { Alert, inputClass } from "@/components/form";
import type { ActionResult } from "@/lib/action-result";
import { addCompany } from "../company-actions";

export function AddCompany() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(addCompany, null);
  const notify = useNotify();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      notify(state);
      form.current?.reset();
    }
  }, [state, notify]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-4">
      {state && !state.ok && <Alert tone="error">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="co-name" className="label">
            Company
          </label>
          <input id="co-name" name="name" required maxLength={120} autoComplete="off" placeholder="e.g. Stripe" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="co-domain" className="label">
            Website <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="co-domain" name="domain" maxLength={253} autoComplete="off" placeholder="stripe.com" className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="co-why" className="label">
          Why this company? <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="co-why" name="why" maxLength={300} autoComplete="off" placeholder="e.g. Payments infra, strong new-grad program" className={inputClass} />
      </div>
      <div>
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary">
          {pending ? "Adding…" : "Add company"}
        </button>
      </div>
    </form>
  );
}
