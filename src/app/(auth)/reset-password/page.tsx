"use client";

import { useActionState, useState } from "react";
import { Alert, buttonClass } from "@/components/form";
import { PasswordField } from "@/components/password-field";
import { checkPassword } from "@/lib/password";
import { updatePassword, type FormState } from "../actions";

// Reached from the reset email: /auth/callback signs the user in, then sends them here.
// src/proxy.ts keeps this page signed-in only. The server re-checks the email and name rule,
// which the browser can't see here.
export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, { status: "idle" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const ready = checkPassword(password).ok && password === confirm;
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <>
      <div>
        <h1 className="display text-[2.75rem] leading-none text-balance">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted">This signs you out on your other devices.</p>
      </div>
      <form action={action} className="flex flex-col gap-4">
        {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
        <PasswordField id="password" label="New password" autoComplete="new-password" withRules onValueChange={setPassword} />
        <PasswordField id="confirm" label="Confirm new password" autoComplete="new-password" onValueChange={setConfirm} />
        {mismatch && <p className="-mt-2 text-sm text-track">The passwords don&apos;t match.</p>}
        <button type="submit" disabled={pending || !ready} className={buttonClass}>
          {pending ? "Saving…" : "Save new password"}
        </button>
      </form>
    </>
  );
}
