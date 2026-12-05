"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, buttonClass, Field } from "@/components/form";
import { PasswordField } from "@/components/password-field";
import { checkPassword } from "@/lib/password";
import { signUp, type FormState } from "../actions";

export default function SignupPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, { status: "idle" });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  if (state.status === "success") {
    return (
      <>
        <h1 className="display text-[2.75rem] leading-none text-balance">Confirm your email</h1>
        <Alert tone="success">
          We sent a confirmation link to <strong>{state.email}</strong>. Open it in this browser to
          finish creating your account.
        </Alert>
      </>
    );
  }

  const ctx = { email, name };
  const ready = checkPassword(password, ctx).ok && password === confirm;
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <>
      <div>
        <h1 className="display text-[2.75rem] leading-none text-balance">Create your account</h1>
        <p className="mt-1 text-sm text-muted">
          Already have one?{" "}
          <Link href="/login" className="text-track hover:underline">
            Sign in
          </Link>
        </p>
      </div>
      <form action={action} className="flex flex-col gap-4">
        {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
        <Field
          id="name"
          label="Full name"
          required
          autoComplete="name"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          withRules
          ctx={ctx}
          onValueChange={setPassword}
        />
        <PasswordField id="confirm" label="Confirm password" autoComplete="new-password" onValueChange={setConfirm} />
        {mismatch && <p className="-mt-2 text-sm text-track">The passwords don&apos;t match.</p>}
        <button type="submit" disabled={pending || !ready} className={buttonClass}>
          {pending ? "Creating account…" : "Create account"}
        </button>
        <p className="text-xs text-muted">
          We also check new passwords against known data breaches. Only a short, anonymous fragment
          of a hash leaves our server, never your password.
        </p>
      </form>
    </>
  );
}
