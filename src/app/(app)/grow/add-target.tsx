"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Alert, inputClass } from "@/components/form";
import { fillFromLinkedIn } from "@/lib/village-actions";
import { addTarget, type AddTargetState } from "./actions";

type Fields = { full_name: string; company: string; role: string; linkedin_url: string; why: string; company_domain: string };
const EMPTY: Fields = { full_name: "", company: "", role: "", linkedin_url: "", why: "", company_domain: "" };

/**
 * `village`: the user has Village linked, so pasting a LinkedIn link fills in their name, role and
 * company (Village's person enrichment, on the server).
 */
export function AddTarget({ village }: { village: boolean }) {
  const [state, action, pending] = useActionState<AddTargetState, FormData>(addTarget, { status: "idle" });
  // key: a fresh, empty form after each successful add; on error it keeps what the user typed.
  return <AddTargetForm key={state.status === "success" ? state.message : "form"} village={village} state={state} action={action} pending={pending} />;
}

function AddTargetForm({
  village,
  state,
  action,
  pending,
}: {
  village: boolean;
  state: AddTargetState;
  action: (fd: FormData) => void;
  pending: boolean;
}) {
  const [f, setF] = useState<Fields>(state.status === "error" ? { ...EMPTY, ...(state.values as Partial<Fields>) } : EMPTY);
  const [looked, setLooked] = useState<{ ok: boolean; text: string; url?: string } | null>(null);
  const [looking, startLookup] = useTransition();
  const firstRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  // After a successful add, put the cursor back at the top, ready for the next person.
  const added = state.status === "success";
  useEffect(() => {
    if (added) firstRef.current?.focus();
  }, [added]);

  function lookup(url: string) {
    if (!village || !url.trim()) return;
    setLooked(null);
    startLookup(async () => {
      const r = await fillFromLinkedIn(url);
      if (!r.ok) {
        setLooked({ ok: false, text: r.message, url: r.url });
        return;
      }
      setF((p) => ({ ...p, full_name: r.full_name, role: r.role ?? "", company: r.company ?? "", company_domain: r.company_domain ?? "" }));
      setLooked({ ok: true, text: "Filled in from LinkedIn. Check the details, then add." });
    });
  }

  const urlField = (
    <div className="flex flex-col gap-1">
      <label htmlFor="t-url" className="label">
        LinkedIn profile <span className="font-normal text-muted">(optional)</span>
      </label>
      <div className="flex gap-2 *:min-w-0">
        <input
          ref={village ? firstRef : undefined}
          id="t-url"
          name="linkedin_url"
          inputMode="url"
          placeholder="linkedin.com/in/name"
          value={f.linkedin_url}
          onChange={set("linkedin_url")}
          onPaste={(e) => lookup(e.clipboardData.getData("text"))}
          aria-describedby={village ? "t-url-hint" : undefined}
          className={inputClass}
        />
        {village && (
          <button type="button" onClick={() => lookup(f.linkedin_url)} disabled={looking} className="btn shrink-0">
            {looking ? "Looking up…" : "Fill in"}
          </button>
        )}
      </div>
      {village && (
        <p id="t-url-hint" role="status" className={`text-xs ${looked ? (looked.ok ? "text-success-ink" : "text-danger-ink") : "text-muted"}`}>
          {looked ? (
            <>
              {looked.text}{" "}
              {looked.url && (
                <a href={looked.url} className="link">
                  Fix it
                </a>
              )}
            </>
          ) : (
            "Paste a link and Village fills in the rest."
          )}
        </p>
      )}
    </div>
  );

  return (
    <form action={action} className="flex flex-col gap-3.5 text-sm">
      {state.status !== "idle" && <Alert tone={state.status === "error" ? "error" : "success"}>{state.message}</Alert>}
      <input type="hidden" name="company_domain" value={f.company_domain} />
      {village && urlField}
      <div className="flex flex-col gap-1">
        <label htmlFor="t-name" className="label">
          Name
        </label>
        <input
          ref={village ? undefined : firstRef}
          id="t-name"
          name="full_name"
          required
          maxLength={200}
          value={f.full_name}
          onChange={set("full_name")}
          className={inputClass}
        />
      </div>
      <div className="grid grid-cols-2 gap-2 *:min-w-0">
        <div className="flex flex-col gap-1">
          <label htmlFor="t-company" className="label">
            Company
          </label>
          <input id="t-company" name="company" maxLength={200} value={f.company} onChange={set("company")} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="t-role" className="label">
            Role
          </label>
          <input id="t-role" name="role" maxLength={200} value={f.role} onChange={set("role")} className={inputClass} />
        </div>
      </div>
      {!village && urlField}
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
          value={f.why}
          onChange={set("why")}
          className={inputClass}
        />
      </div>
      <button type="submit" disabled={pending || looking} className="btn btn-primary btn-lg mt-1 w-full">
        {pending ? "Adding…" : "Add to queue"}
      </button>
    </form>
  );
}
