"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Alert, inputClass } from "@/components/form";
import { ASK_KINDS, ASK_KIND_LABEL } from "@/lib/asks";
import { quickAddContact, type QuickAddState } from "./actions";

const CADENCES = [
  { value: "", label: "No reminders" },
  { value: "14", label: "Every 2 weeks" },
  { value: "30", label: "Every month" },
  { value: "60", label: "Every 2 months" },
  { value: "90", label: "Every 3 months" },
  { value: "180", label: "Every 6 months" },
];

const selectClass = `${inputClass} py-1.5`;

export function QuickAdd() {
  const [askKind, setAskKind] = useState("");
  const [state, action, pending] = useActionState<QuickAddState, FormData>(async (prev, formData) => {
    const result = await quickAddContact(prev, formData);
    if (result.status === "success") setAskKind(""); // React resets the other (uncontrolled) fields itself
    return result;
  }, { status: "idle" });
  const nameRef = useRef<HTMLInputElement>(null);

  // After a successful add, put the cursor back in Name, ready for the next person.
  useEffect(() => {
    if (state.status === "success") nameRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-3.5 text-sm">
      {state.status !== "idle" && <Alert tone={state.status === "error" ? "error" : "success"}>{state.message}</Alert>}
      <div className="flex flex-col gap-1">
        <label htmlFor="qa-name" className="label">
          Name
        </label>
        <input ref={nameRef} id="qa-name" name="full_name" required maxLength={200} className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-2 *:min-w-0">
        <div className="flex flex-col gap-1">
          <label htmlFor="qa-company" className="label">
            Company
          </label>
          <input id="qa-company" name="company" maxLength={200} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="qa-role" className="label">
            Role
          </label>
          <input id="qa-role" name="role" maxLength={200} className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="qa-met" className="label">
          How you met <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="qa-met" name="how_met" maxLength={500} placeholder="e.g. Career fair, intro from Sam" className={inputClass} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="qa-cadence" className="label">
          Keep in touch
        </label>
        <select id="qa-cadence" name="cadence_days" defaultValue="60" className={selectClass}>
          {CADENCES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="qa-ask" className="label">
          Something to ask them?
        </label>
        <select id="qa-ask" name="ask_kind" value={askKind} onChange={(e) => setAskKind(e.target.value)} className={selectClass}>
          <option value="">Not right now</option>
          {ASK_KINDS.map((k) => (
            <option key={k} value={k}>
              {ASK_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      {askKind && (
        <div className="flex flex-col gap-1">
          <label htmlFor="qa-detail" className="label">
            What exactly? <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="qa-detail" name="ask_detail" maxLength={250} placeholder="e.g. Referral for Software Engineer, Payments" className={inputClass} />
          <p className="text-xs text-muted">It&apos;ll show up in Due today so you can send it.</p>
        </div>
      )}
      {askKind && (
        <div className="flex flex-col gap-1">
          <label htmlFor="qa-deadline" className="label">
            Deadline <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="qa-deadline" name="ask_deadline" type="date" aria-describedby="qa-deadline-hint" className={`${inputClass} w-48`} />
          <p id="qa-deadline-hint" className="text-xs text-muted">
            When the application closes, for example. Follow-ups are moved up so they land in time.
          </p>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary btn-lg mt-1 w-full"
      >
        {pending ? "Adding…" : "Add contact"}
      </button>
    </form>
  );
}
