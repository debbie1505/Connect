"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { useRowStatus } from "./row-form";

/** A submit button that disables itself while its form's server action runs (no double submits). */
export function SubmitButton({ children, pendingLabel, ...props }: ComponentProps<"button"> & { pendingLabel?: string }) {
  const form = useFormStatus();
  const row = useRowStatus();
  const pending = form.pending || !!row?.pending;
  const data = form.pending ? form.data : (row?.data ?? null);
  // With several submit buttons in one form, only the one that was clicked shows its pending label.
  const mine = pending && (!props.name || data?.get(props.name) === props.value);
  return (
    <button type="submit" aria-busy={mine} {...props} disabled={pending || props.disabled}>
      {mine && pendingLabel ? pendingLabel : children}
    </button>
  );
}
