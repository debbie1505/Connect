"use client";

import { Check, Copy, PencilLine } from "lucide-react";
import { useActionState, useId, useRef, useState, type ReactNode } from "react";
import { draftMessage, suggestNext, writeBrief, type AiState } from "@/lib/ai/actions";
import { AI_DAILY_LIMIT, CONNECTION_NOTE_MAX, EXTRA_MAX } from "@/lib/ai/config";
import { Alert, inputClass } from "./form";

// AI features in the UI. Nothing is sent to Claude until the user presses a button, and each
// panel says what will be sent (PRODUCT.md: AI features must disclose what they send).

const IDLE: AiState = { status: "idle" };

/** "17 of 20 AI uses left today", from the latest answer, else from the page. */
function usesLeft(state: AiState, initial: number): number {
  return state.status !== "idle" && state.remaining != null ? state.remaining : initial;
}

/** Uses left, and exactly what pressing the button sends: one click away, never hidden. */
function UsesNote({ left, sends }: { left: number; sends: ReactNode }) {
  return (
    <div className="text-sm text-muted">
      <p>
        {left} of {AI_DAILY_LIMIT} AI uses left today.
      </p>
      <details className="mt-1">
        <summary className="cursor-pointer font-medium text-accent hover:underline">What&apos;s sent to Claude?</summary>
        <p className="mt-1 max-w-prose">{sends}</p>
      </details>
    </div>
  );
}

export type DraftOption = { value: string; label: string };

/**
 * "Draft a message": pick what it's for, optionally say what to mention, and get a draft to edit
 * and copy. The user always sends it themselves; Connect never sends messages.
 */
export function DraftMessage({
  subject,
  id,
  options,
  initial,
  usesLeft: initialLeft,
  sends,
  label = "Draft a message",
  ghost = false,
}: {
  subject: "contact" | "target";
  id: string;
  options: DraftOption[];
  /** Open with this purpose chosen (links from Today use ?draft=). */
  initial?: string;
  usesLeft: number;
  /** What pressing Write sends to Claude, in plain words. */
  sends: string;
  label?: string;
  /** A quiet trigger, for busy list rows. */
  ghost?: boolean;
}) {
  const [open, setOpen] = useState(initial != null);
  const [state, action, pending] = useActionState(draftMessage, IDLE);
  const panelId = useId();
  const left = usesLeft(state, initialLeft);
  const note = options.length === 1 && options[0]!.value === "note";
  const selected = initial && options.some((o) => o.value === initial) ? initial : options[0]?.value;

  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
        className={ghost ? "btn btn-ghost -ml-3" : "btn"}
      >
        <PencilLine aria-hidden className="size-4" />
        {label}
      </button>
    );
  }

  return (
    <div id={panelId} className="rounded-lg border border-line bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-medium">{label}</h3>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost -mr-2 -mt-1.5 text-sm">
          Close
        </button>
      </div>
      <form action={action} className="mt-3 flex flex-col gap-4">
        <input type="hidden" name="subject" value={subject} />
        <input type="hidden" name="id" value={id} />
        {options.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${panelId}-purpose`} className="label">
              What&apos;s it for?
            </label>
            <select id={`${panelId}-purpose`} name="purpose" defaultValue={selected} className={inputClass}>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="purpose" value={selected} />
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${panelId}-extra`} className="label">
            Anything to mention? <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id={`${panelId}-extra`}
            name="extra"
            maxLength={EXTRA_MAX}
            autoComplete="off"
            placeholder={note ? "e.g. I'm applying to their team" : "e.g. congratulate them on the new role"}
            className={inputClass}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={pending || left <= 0} aria-busy={pending} className="btn btn-primary">
            {pending ? "Writing…" : state.status === "ok" ? "Write another" : "Write draft"}
          </button>
        </div>
        <UsesNote left={left} sends={sends} />
      </form>
      {state.status === "error" && (
        <div className="mt-4">
          <Alert tone="error">{state.message}</Alert>
        </div>
      )}
      {state.status === "ok" && <DraftResult key={state.at} text={state.text} limit={note ? CONNECTION_NOTE_MAX : undefined} />}
    </div>
  );
}

/** The draft, editable in place, with a copy button. A connection note shows its length. */
function DraftResult({ text, limit }: { text: string; limit?: number }) {
  const [value, setValue] = useState(text);
  const [copied, setCopied] = useState(false);
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const over = limit != null && value.length > limit;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard permission: select the text so the user can copy it themselves.
      ref.current?.select();
    }
  }

  return (
    <div className="mt-5 flex flex-col gap-1.5 border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="label">
          Draft
        </label>
        {limit != null && (
          <span id={`${id}-count`} className={`tabular text-sm ${over ? "font-medium text-danger-ink" : "text-muted"}`}>
            {value.length} / {limit}
            {over && " · too long for LinkedIn"}
          </span>
        )}
      </div>
      <textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={limit ? 4 : 8}
        aria-describedby={limit != null ? `${id}-count` : undefined}
        className={`${inputClass} leading-relaxed`}
      />
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="btn">
          {copied ? <Check aria-hidden className="size-4 text-success-ink" /> : <Copy aria-hidden className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <p role="status" className="text-sm text-muted">
          {copied ? "Copied. Paste it into LinkedIn or your email." : "Check it, make it yours, then send it yourself."}
        </p>
      </div>
    </div>
  );
}

/** The brief before a call: kept on the contact, rewritten on request. */
export function BriefCard({
  id,
  brief,
  writtenAgo,
  usesLeft: initialLeft,
}: {
  id: string;
  brief: string | null;
  writtenAgo: string | null;
  usesLeft: number;
}) {
  const [state, action, pending] = useActionState(writeBrief, IDLE);
  const left = usesLeft(state, initialLeft);
  return (
    <div className="flex flex-col gap-4">
      {brief ? (
        <div>
          <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed">{brief}</p>
          {writtenAgo && <p className="mt-2 text-sm text-muted">Written {writtenAgo} by Claude, from your notes and timeline.</p>}
        </div>
      ) : (
        <p className="text-[0.9375rem] text-muted">Get a short summary of who they are to you, what you&apos;ve talked about and what&apos;s still open.</p>
      )}
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <div>
          <button type="submit" disabled={pending || left <= 0} aria-busy={pending} className="btn">
            {pending ? "Writing…" : brief ? "Write a new brief" : "Write a brief"}
          </button>
        </div>
        <UsesNote left={left} sends="Their name, role, company, how you met and tags, your notes, their last 25 timeline entries, their asks and your About you (Settings), to Claude, Anthropic's AI." />
      </form>
    </div>
  );
}

/** "Pick for me" on Today. The picks themselves are rendered by the server once saved. */
export function SuggestButton({ again, usesLeft: initialLeft }: { again: boolean; usesLeft: number }) {
  const [state, action, pending] = useActionState(suggestNext, IDLE);
  const left = usesLeft(state, initialLeft);
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <div>
        <button type="submit" disabled={pending || left <= 0} aria-busy={pending} className="btn">
          {pending ? "Picking…" : again ? "Pick again" : "Pick for me"}
        </button>
      </div>
      <UsesNote
        left={left}
        sends="Names, roles and companies of the people on your lists, how you met them, why you want to meet the people you're reaching, your open asks, your goals and your About you (Settings), to Claude, Anthropic's AI. Not your notes."
      />
    </form>
  );
}
