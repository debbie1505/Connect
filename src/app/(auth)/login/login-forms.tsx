"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, buttonClass, Field } from "@/components/form";
import { PasswordField } from "@/components/password-field";
import { sendMagicLink, signInWithPassword, type FormState } from "../actions";

const idle: FormState = { status: "idle" };

export function LoginForms({ next }: { next?: string }) {
  const [mode, setMode] = useState<"password" | "link">("password");
  return mode === "password" ? (
    <PasswordLogin next={next} onUseLink={() => setMode("link")} />
  ) : (
    <LinkLogin next={next} onUsePassword={() => setMode("password")} />
  );
}

function PasswordLogin({ next, onUseLink }: { next?: string; onUseLink: () => void }) {
  const [state, action, pending] = useActionState(signInWithPassword, idle);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <Field id="email" label="Email" type="email" required autoComplete="email" defaultValue={state.email} />
      <PasswordField id="password" label="Password" autoComplete="current-password" />
      <div className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="text-indigo-600 hover:underline">
          Forgot password?
        </Link>
      </div>
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <button type="button" onClick={onUseLink} className="text-sm opacity-75 hover:opacity-100">
        Email me a sign-in link instead
      </button>
    </form>
  );
}

function LinkLogin({ next, onUsePassword }: { next?: string; onUsePassword: () => void }) {
  const [state, action, pending] = useActionState(sendMagicLink, idle);
  if (state.status === "success") {
    return (
      <Alert tone="success">
        Check <strong>{state.email}</strong> for a sign-in link. Open it in this browser.
      </Alert>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <Field id="email" label="Email" type="email" required autoComplete="email" defaultValue={state.email} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      <button type="button" onClick={onUsePassword} className="text-sm opacity-75 hover:opacity-100">
        Use my password instead
      </button>
    </form>
  );
}
