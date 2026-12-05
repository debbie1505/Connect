"use client";

import { addTransitionType, createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { useNotify } from "./feedback";
import { finishRunningMotion, ROW_ACTION } from "./motion";

type RowAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/** Pending state for a RowForm's buttons (useFormStatus only sees native form submissions). */
export const RowStatus = createContext<{ pending: boolean; data: FormData | null } | null>(null);
export const useRowStatus = () => useContext(RowStatus);

/**
 * A form for a button on a list row. It reports the result in the app's feedback message, and if the
 * row leaves the list (done, snoozed, removed), moves keyboard focus to the next row, or to the
 * list's heading when it was the last one, instead of dropping it at the top of the page.
 * Rows mark themselves with data-row and an id; headings that can take focus have tabIndex={-1}.
 *
 * With JavaScript, the submit runs in a transition tagged "row-action", which is what animates the
 * row out (components/motion.tsx). Before hydration the form still posts to the server action.
 */
export function RowForm({
  action,
  className,
  children,
  motion = true,
}: {
  action: RowAction;
  className?: string;
  children: ReactNode;
  /** false for controls that change a value in place (counters, settings): nothing should move. */
  motion?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [data, setData] = useState<FormData | null>(null);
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
        e.preventDefault();
        if (pending) return;
        const form = e.currentTarget;
        const row = form.closest("[data-row]");
        const sibling = (row?.nextElementSibling ?? row?.previousElementSibling) as HTMLElement | null;
        const heading = row?.closest("section")?.querySelector("h2[id]");
        plan.current = { row, next: sibling?.id || null, fallback: heading?.id ?? null };
        form.closest("details[open]")?.removeAttribute("open"); // close the Snooze menu
        const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        setData(fd);
        finishRunningMotion();
        startTransition(() => {
          if (motion) addTransitionType(ROW_ACTION);
          formAction(fd);
        });
      }}
    >
      <RowStatus.Provider value={{ pending, data }}>{children}</RowStatus.Provider>
    </form>
  );
}
