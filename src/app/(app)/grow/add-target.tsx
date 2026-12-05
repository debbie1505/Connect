"use client";

import { useActionState, useEffect, useRef } from "react";
import { Alert, inputClass } from "@/components/form";
import { addTarget, type AddTargetState } from "./actions";

export function AddTarget() {
  const [state, action, pending] = useActionState<AddTargetState, FormData>(addTarget, { status: "idle" });
  const nameRef = useRef<HTMLInputElement>(null);
  const v = (k: string) => (state.status === "error" ? (state.values?.[k] ?? "") : "");

  // After a successful add, put the cursor back in Name, ready for the next person.
  useEffect(() => {
    if (state.status === "success") nameRef.current?.focus();
  }, [state]);

  return (
    // key: remount after each result, so defaultValues reset on success and keep the input on error.
    <form action={action} key={state.message} className="flex flex-col gap-3.5 text-sm">
      {state.status !== "idle" && <Alert tone={state.status === "error" ? "error" : "success"}>{state.message}</Alert>}
      <div className="flex flex-col gap-1">
        <label htmlFor="t-name" className="label">
          Name
        </label>
        <input ref={nameRef} id="t-name" name="full_name" required maxLength={200} defaultValue={v("full_name")} className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-2 *:min-w-0">
        <div className="flex flex-col gap-1">
          <label htmlFor="t-company" className="label">
            Company
          </label>
          <input id="t-company" name="company" maxLength={200} defaultValue={v("company")} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="t-role" className="label">
            Role
          </label>
          <input id="t-role" name="role" maxLength={200} defaultValue={v("role")} className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="t-url" className="label">
          LinkedIn profile <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="t-url"
          name="linkedin_url"
          inputMode="url"
          placeholder="linkedin.com/in/name"
          defaultValue={v("linkedin_url")}
          className={inputClass}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="t-why" className="label">
          Why them? <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="t-why"
          name="why"
          rows={2}
          maxLength={500}
          placeholder="e.g. Works on payments infra, went to RIT"
          defaultValue={v("why")}
          className={inputClass}
        />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary btn-lg mt-1 w-full">
        {pending ? "Adding…" : "Add to queue"}
      </button>
    </form>
  );
}
