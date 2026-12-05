"use client";

import { useActionState, type ReactNode } from "react";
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
  return (
    <form action={formAction} className={className}>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {children}
    </form>
  );
}
