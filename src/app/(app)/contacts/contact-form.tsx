"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, buttonClass, inputClass } from "@/components/form";
import { CADENCE_OPTIONS } from "@/lib/labels";
import type { FormState } from "./actions";

export type ContactDefaults = Partial<
  Record<"full_name" | "company" | "role" | "email" | "linkedin_url" | "how_met" | "notes" | "tags" | "cadence_days", string>
>;

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults?: ContactDefaults;
  submitLabel: string;
  cancelHref: string;
};

/** Shared by "Add contact" and "Edit contact". After an error, it shows what the user typed again. */
export function ContactForm({ action, defaults = {}, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const v = (name: keyof ContactDefaults) => state.values?.[name] ?? defaults[name] ?? "";

  return (
    <form action={formAction} className="card flex max-w-2xl flex-col gap-4 p-6">
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}

      <Row>
        <Text name="full_name" label="Full name" required maxLength={200} autoComplete="off" defaultValue={v("full_name")} />
      </Row>
      <Row>
        <Text name="role" label="Role" maxLength={200} defaultValue={v("role")} />
        <Text name="company" label="Company" maxLength={200} defaultValue={v("company")} />
      </Row>
      <Row>
        <Text name="email" label="Email" type="email" maxLength={320} autoComplete="off" defaultValue={v("email")} />
        <Text
          name="linkedin_url"
          label="LinkedIn profile"
          placeholder="linkedin.com/in/name"
          maxLength={500}
          defaultValue={v("linkedin_url")}
        />
      </Row>
      <Row>
        <Text name="how_met" label="How you met" placeholder="e.g. Career fair, intro from Sam" maxLength={500} defaultValue={v("how_met")} />
      </Row>
      <Row>
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="cadence_days" className="text-sm font-medium">
            Keep in touch
          </label>
          <select id="cadence_days" name="cadence_days" defaultValue={v("cadence_days")} key={v("cadence_days")} className={inputClass}>
            {CADENCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <Text name="tags" label="Tags" placeholder="mentor, alumni, fintech" maxLength={1000} defaultValue={v("tags")} hint="Separate with commas." />
      </Row>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={5}
          maxLength={10000}
          defaultValue={v("notes")}
          placeholder="What you talked about, what they care about, things to remember…"
          className={inputClass}
        />
      </div>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href={cancelHref} className="text-sm text-muted hover:opacity-100">
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-4 sm:flex-row">{children}</div>;
}

function Text({
  name,
  label,
  hint,
  ...props
}: React.ComponentProps<"input"> & { name: string; label: string; hint?: string }) {
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input id={name} name={name} className={inputClass} {...props} />
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
