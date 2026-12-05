"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, buttonClass, Field } from "@/components/form";
import { requestPasswordReset, type FormState } from "../actions";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {
    status: "idle",
  });

  return (
    <>
      <div>
        <h1 className="display text-[2.75rem] leading-none text-balance">Reset your password</h1>
        <p className="mt-1 text-sm text-muted">We&apos;ll email you a link to choose a new one.</p>
      </div>
      {state.status === "success" ? (
        <Alert tone="success">
          If <strong>{state.email}</strong> has a Connect account, a reset link is on its way. Open
          it in this browser.
        </Alert>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
          <Field id="email" label="Email" type="email" required autoComplete="email" defaultValue={state.email} />
          <button type="submit" disabled={pending} className={buttonClass}>
            {pending ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
      <Link href="/login" className="text-sm text-track hover:underline">
        Back to sign in
      </Link>
    </>
  );
}
