"use client";

import { useActionState, useEffect, useRef } from "react";
import { Alert, inputClass } from "@/components/form";
import { ASK_KINDS, ASK_KIND_LABEL } from "@/lib/asks";
import { INTERACTION_LABEL } from "@/lib/labels";
import { INTERACTION_KINDS } from "@/lib/schemas";
import { addAsk, logInteraction, type FormState } from "../actions";

const idle: FormState = { status: "idle" };
const btn = "rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60";

export function LogInteractionForm({ contactId, today }: { contactId: string; today: string }) {
  const [state, action, pending] = useActionState(logInteraction, idle);
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state.status === "success") summaryRef.current?.focus();
  }, [state]);
  const v = (k: string, d: string) => (state.status === "error" ? (state.values?.[k] ?? d) : d);

  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="contact_id" value={contactId} />
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="kind" className="font-medium">
            What happened
          </label>
          <select id="kind" name="kind" defaultValue={v("kind", "message")} key={v("kind", "message")} className={inputClass}>
            {INTERACTION_KINDS.map((k) => (
              <option key={k} value={k}>
                {INTERACTION_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="occurred_on" className="font-medium">
            When
          </label>
          <input id="occurred_on" name="occurred_on" type="date" max={today} required defaultValue={v("occurred_on", today)} className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="summary" className="font-medium">
          Notes <span className="font-normal opacity-60">(optional)</span>
        </label>
        <textarea
          ref={summaryRef}
          id="summary"
          name="summary"
          rows={2}
          maxLength={5000}
          defaultValue={v("summary", "")}
          placeholder="What you talked about, what to follow up on"
          className={inputClass}
        />
      </div>
      <button type="submit" disabled={pending} className={btn}>
        {pending ? "Saving…" : "Add to timeline"}
      </button>
    </form>
  );
}

export function AddAskForm({ contactId, today, company }: { contactId: string; today: string; company: string | null }) {
  const [state, action, pending] = useActionState(addAsk, idle);
  const v = (k: string, d: string) => (state.status === "error" ? (state.values?.[k] ?? d) : d);

  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="contact_id" value={contactId} />
      {state.status !== "idle" && <Alert tone={state.status === "error" ? "error" : "success"}>{state.message}</Alert>}
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="ask-kind" className="font-medium">
            Type
          </label>
          <select id="ask-kind" name="kind" defaultValue={v("kind", "referral")} key={v("kind", "referral")} className={inputClass}>
            {ASK_KINDS.map((k) => (
              <option key={k} value={k}>
                {ASK_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <label htmlFor="ask-title" className="font-medium">
            What you&apos;re asking for
          </label>
          <input
            id="ask-title"
            name="title"
            required
            maxLength={300}
            defaultValue={v("title", "")}
            placeholder={company ? `e.g. Referral for Software Engineer at ${company}` : "e.g. Intro to their design lead"}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="ask-date" className="font-medium">
            Send it on
          </label>
          <input id="ask-date" name="next_action_on" type="date" min={today} required defaultValue={v("next_action_on", today)} className={inputClass} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={btn}>
        {pending ? "Adding…" : "Add ask"}
      </button>
    </form>
  );
}
