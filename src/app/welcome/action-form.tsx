"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { Alert } from "@/components/form";
import type { StepState } from "./actions";

/** A setup step's form: runs the step's action and shows its error above the fields. */
export function ActionForm({
  action,
  children,
  className = "",
}: {
  action: (prev: StepState, formData: FormData) => Promise<StepState>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  // Setup finished: a full page load of Today (see finish() in actions.ts for why not a redirect).
  useEffect(() => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load on purpose: the router can reuse a stale app shell
    if (state && "done" in state) window.location.assign("/today");
  }, [state]);
  return (
    <form action={formAction} className={className}>
      {state && "error" in state && <Alert tone="error">{state.error}</Alert>}
      {children}
    </form>
  );
}
