"use client";

import { useActionState, useEffect, useRef } from "react";
import { Alert, inputClass } from "@/components/form";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { ASK_KINDS, ASK_KIND_LABEL } from "@/lib/asks";
import { INTERACTION_LABEL } from "@/lib/labels";
import { INTERACTION_KINDS } from "@/lib/schemas";
import { addAsk, deleteAsk, editAsk, logInteraction, type FormState } from "../actions";

const idle: FormState = { status: "idle" };
const btn = "btn btn-primary";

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
          <label htmlFor="kind" className="label">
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
          <label htmlFor="occurred_on" className="label">
            When
          </label>
          <input id="occurred_on" name="occurred_on" type="date" max={today} required defaultValue={v("occurred_on", today)} className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="summary" className="label">
          Notes <span className="font-normal text-muted">(optional)</span>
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
          <label htmlFor="ask-kind" className="label">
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
          <label htmlFor="ask-title" className="label">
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
          <label htmlFor="ask-date" className="label">
            Send it on
          </label>
          <input id="ask-date" name="next_action_on" type="date" min={today} required defaultValue={v("next_action_on", today)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="ask-deadline" className="label">
            Deadline <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="ask-deadline" name="deadline" type="date" defaultValue={v("deadline", "")} className={inputClass} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={btn}>
        {pending ? "Adding…" : "Add ask"}
      </button>
    </form>
  );
}

/** "Edit or delete" under an open ask: fix the wording, the type or the deadline, or remove it (with Undo). */
export function EditAsk({ ask }: { ask: { id: string; kind: string; title: string; deadline: string | null } }) {
  return (
    <details className="group mt-3 text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center rounded-md font-medium text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        Edit or delete<span className="sr-only"> this ask</span>
      </summary>
      <div className="mt-3 space-y-4 rounded-lg border border-line p-4">
        <RowForm key={`${ask.kind}|${ask.title}|${ask.deadline}`} action={editAsk} motion={false} className="space-y-3">
          <input type="hidden" name="id" value={ask.id} />
          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={`edit-kind-${ask.id}`} className="label">
                Type
              </label>
              <select id={`edit-kind-${ask.id}`} name="kind" defaultValue={ask.kind} className={inputClass}>
                {ASK_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {ASK_KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-w-48 flex-1 flex-col gap-1">
              <label htmlFor={`edit-title-${ask.id}`} className="label">
                What you&apos;re asking for
              </label>
              <input id={`edit-title-${ask.id}`} name="title" required maxLength={300} defaultValue={ask.title} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`edit-deadline-${ask.id}`} className="label">
                Deadline
              </label>
              <input id={`edit-deadline-${ask.id}`} name="deadline" type="date" defaultValue={ask.deadline ?? ""} className={inputClass} />
            </div>
          </div>
          <SubmitButton pendingLabel="Saving…" className="btn">
            Save changes
          </SubmitButton>
        </RowForm>
        <RowForm action={deleteAsk} className="border-t border-line pt-4">
          <input type="hidden" name="id" value={ask.id} />
          <SubmitButton pendingLabel="Deleting…" className="btn btn-ghost -ml-3 text-danger-ink">
            Delete this ask
          </SubmitButton>
        </RowForm>
      </div>
    </details>
  );
}
