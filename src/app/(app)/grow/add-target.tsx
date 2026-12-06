"use client";

import { Link2, PencilLine } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { Alert, inputClass } from "@/components/form";
import { fillFromLinkedIn } from "@/lib/village-actions";
import { addTarget, type AddTargetState } from "./actions";

type Mode = "linkedin" | "manual";
type Fields = { full_name: string; company: string; role: string; linkedin_url: string; why: string; company_domain: string };
const EMPTY: Fields = { full_name: "", company: "", role: "", linkedin_url: "", why: "", company_domain: "" };

/**
 * Two ways in, chosen up front: paste a LinkedIn link (looked up through Village when it's linked),
 * or type the details by hand. Both submit the same fields to addTarget.
 * `village`: the user has Village linked, so a pasted link fills in the rest.
 */
export function AddTarget({ village, prefill }: { village: boolean; prefill?: Partial<Fields> }) {
  const [state, action, pending] = useActionState<AddTargetState, FormData>(addTarget, { status: "idle" });
  // key: a fresh, empty form after each successful add; on error it keeps what the user typed.
  return (
    <AddTargetForm
      key={state.status === "success" ? state.message : "form"}
      village={village}
      prefill={prefill}
      state={state}
      action={action}
      pending={pending}
    />
  );
}

function AddTargetForm({
  village,
  prefill,
  state,
  action,
  pending,
}: {
  village: boolean;
  prefill?: Partial<Fields>;
  state: AddTargetState;
  action: (fd: FormData) => void;
  pending: boolean;
}) {
  const start: Fields = { ...EMPTY, ...prefill };
  const initial: Fields = state.status === "error" ? { ...start, ...(state.values as Partial<Fields>) } : start;
  const [mode, setMode] = useState<Mode>(state.status === "error" && !initial.linkedin_url ? "manual" : "linkedin");
  const [f, setF] = useState<Fields>(initial);
  const [looked, setLooked] = useState<{ ok: boolean; text: string; url?: string } | null>(null);
  const [looking, startLookup] = useTransition();
  const urlRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  // After a successful add, put the cursor where the next person starts.
  const added = state.status === "success";
  useEffect(() => {
    if (added) urlRef.current?.focus();
  }, [added]);

  function lookup(url: string) {
    if (!village) return;
    if (!url.trim()) {
      urlRef.current?.reportValidity(); // the field is required: the browser says "fill this in"
      return;
    }
    setLooked(null);
    startLookup(async () => {
      const r = await fillFromLinkedIn(url);
      if (!r.ok) {
        setLooked({ ok: false, text: `${r.message} You can fill in the details below.`, url: r.url });
        return;
      }
      setF((p) => ({ ...p, full_name: r.full_name, role: r.role ?? "", company: r.company ?? "", company_domain: r.company_domain ?? "" }));
      setLooked({ ok: true, text: "Found them. Check the details, then add." });
    });
  }

  function choose(next: Mode) {
    setMode(next);
    requestAnimationFrame(() => (next === "linkedin" ? urlRef : nameRef).current?.focus());
  }

  // With Village, the LinkedIn path shows the details once the link is looked up (or the lookup failed).
  const showDetails = mode === "manual" || !village || looked !== null || f.full_name !== "";

  return (
    <form action={action} className="flex flex-col gap-4 text-sm">
      <div role="group" aria-label="How to add them" className="grid grid-cols-2 gap-1 rounded-lg bg-subtle p-1">
        <ModeOption checked={mode === "linkedin"} onSelect={() => choose("linkedin")} icon={<Link2 aria-hidden className="size-4 shrink-0 max-[360px]:hidden" />}>
          LinkedIn link
        </ModeOption>
        <ModeOption checked={mode === "manual"} onSelect={() => choose("manual")} icon={<PencilLine aria-hidden className="size-4 shrink-0 max-[360px]:hidden" />}>
          Add manually
        </ModeOption>
      </div>

      {state.status !== "idle" && <Alert tone={state.status === "error" ? "error" : "success"}>{state.message}</Alert>}

      <input type="hidden" name="company_domain" value={f.company_domain} />

      {mode === "linkedin" && (
        <div className="flex flex-col gap-1">
          <label htmlFor="t-url" className="label">
            LinkedIn profile link
          </label>
          <div className="flex gap-2 *:min-w-0">
            <input
              ref={urlRef}
              id="t-url"
              name="linkedin_url"
              inputMode="url"
              required
              autoComplete="off"
              placeholder="linkedin.com/in/name"
              value={f.linkedin_url}
              onChange={set("linkedin_url")}
              onPaste={(e) => lookup(e.clipboardData.getData("text"))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && village && !showDetails) {
                  e.preventDefault();
                  lookup(f.linkedin_url);
                }
              }}
              aria-describedby="t-url-hint"
              className={inputClass}
            />
            {village && showDetails && (
              <button type="button" onClick={() => lookup(f.linkedin_url)} disabled={looking} className="btn shrink-0">
                {looking ? "Looking up…" : "Look up again"}
              </button>
            )}
          </div>
          <p
            id="t-url-hint"
            role="status"
            className={`text-sm ${looked ? (looked.ok ? "text-success-ink" : "text-danger-ink") : "text-muted"}`}
          >
            {looked ? (
              <>
                {looked.text}{" "}
                {looked.url && (
                  <a href={looked.url} className="link">
                    Fix it
                  </a>
                )}
              </>
            ) : village ? (
              "Paste their profile link and we'll fill in their name, role and company."
            ) : (
              "Copy the link from their LinkedIn profile, then add their name below."
            )}
          </p>
        </div>
      )}

      {showDetails && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="t-name" className="label">
              Name
            </label>
            <input
              ref={nameRef}
              id="t-name"
              name="full_name"
              required
              maxLength={200}
              autoComplete="off"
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
          {mode === "manual" && (
            <div className="flex flex-col gap-1">
              <label htmlFor="t-url-manual" className="label">
                LinkedIn profile <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="t-url-manual"
                name="linkedin_url"
                inputMode="url"
                placeholder="linkedin.com/in/name"
                value={f.linkedin_url}
                onChange={set("linkedin_url")}
                className={inputClass}
              />
            </div>
          )}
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
        </>
      )}

      {showDetails ? (
        <button type="submit" disabled={pending || looking} className="btn btn-primary btn-lg w-full">
          {pending ? "Adding…" : "Add to To reach"}
        </button>
      ) : (
        // Before the lookup, the main button does the lookup: the next step is always one click away.
        <button type="button" onClick={() => lookup(f.linkedin_url)} disabled={looking} className="btn btn-primary btn-lg w-full">
          {looking ? "Looking up…" : "Look up and continue"}
        </button>
      )}
    </form>
  );
}

/** One half of the "how to add them" switch: a toggle button styled as a segment. */
function ModeOption({ checked, onSelect, icon, children }: { checked: boolean; onSelect: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onSelect}
      className={`flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-center text-sm font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/20 ${
        checked ? "bg-card text-ink shadow-[0_1px_2px_0_rgb(24_24_27_/_0.05)] ring-1 ring-line" : "text-muted hover:text-ink"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
