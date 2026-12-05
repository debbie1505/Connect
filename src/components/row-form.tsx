"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { useNotify } from "./feedback";

type RowAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/**
 * A form for a button on a list row. It reports the result in the app's feedback message, and if the
 * row leaves the list (done, snoozed, removed), moves keyboard focus to the next row, or to the
 * list's heading when it was the last one, instead of dropping it at the top of the page.
 * Rows mark themselves with data-row and an id; headings that can take focus have tabIndex={-1}.
 * Works without JavaScript too (useActionState submits as a plain form).
 */
export function RowForm({ action, className, children }: { action: RowAction; className?: string; children: ReactNode }) {
  const [state, formAction] = useActionState(action, null);
  const notify = useNotify();
  const plan = useRef<{ row: Element | null; next: string | null; fallback: string | null } | null>(null);

  useEffect(() => {
    if (!state) return;
    notify(state);
    const p = plan.current;
    plan.current = null;
    if (!p?.row) return;
    // Give the refreshed list a moment to render, then only move focus if the row really left.
    const t = setTimeout(() => {
      if (p.row!.isConnected) return;
      const to = (p.next && document.getElementById(p.next)) || (p.fallback && document.getElementById(p.fallback));
      (to as HTMLElement | null)?.focus();
    }, 80);
    return () => clearTimeout(t);
  }, [state, notify]);

  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        const row = e.currentTarget.closest("[data-row]");
        const sibling = (row?.nextElementSibling ?? row?.previousElementSibling) as HTMLElement | null;
        const heading = row?.closest("section")?.querySelector("h2[id]");
        plan.current = { row, next: sibling?.id || null, fallback: heading?.id ?? null };
      }}
    >
      {children}
    </form>
  );
}
