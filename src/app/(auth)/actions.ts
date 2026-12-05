"use server";

import type { AuthError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/lib/env";
import { checkPassword } from "@/lib/password";
import { timesPwned } from "@/lib/pwned";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** Echoed back so the form keeps what the user typed (never the password). */
  email?: string;
  name?: string;
};

const emailSchema = z.email("Enter a valid email address.");

async function origin() {
  // The origin the user is actually on: localhost, a Vercel preview, or production.
  return (await headers()).get("origin") ?? env.siteUrl;
}

function field(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

/** Turn Supabase errors into messages that never reveal whether an account exists. */
function friendly(error: AuthError, fallback: string): string {
  switch (error.code) {
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
    case "weak_password":
      return "That password doesn't meet the requirements.";
    case "same_password":
      return "Choose a password you haven't used for this account.";
    default:
      return fallback;
  }
}

/** Shared server-side password checks: policy, confirmation, and known breaches. */
async function validateNewPassword(
  password: string,
  confirm: string,
  ctx: { email?: string; name?: string },
): Promise<string | null> {
  const { ok, failed } = checkPassword(password, ctx);
  if (!ok) return `Password needs: ${failed.map((r) => r.label.toLowerCase()).join("; ")}.`;
  if (password !== confirm) return "The passwords don't match.";
  const pwned = await timesPwned(password);
  if (pwned && pwned > 0) {
    return `This password has appeared in ${pwned.toLocaleString()} data breaches, so attackers try it first. Choose a different one.`;
  }
  return null;
}

// ─── Sign in with password ────────────────────────────────────────────────────

export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email").trim();
  const password = field(formData, "password");
  if (!emailSchema.safeParse(email).success || !password) {
    return { status: "error", message: "Enter your email and password.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const message =
      error.code === "email_not_confirmed"
        ? "Confirm your email first: open the link we sent when you signed up."
        : friendly(error, "Email or password is incorrect.");
    return { status: "error", message, email };
  }

  redirect(safeRedirectPath(field(formData, "next")));
}

// ─── Sign up ──────────────────────────────────────────────────────────────────

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = field(formData, "name").trim().slice(0, 100);
  const email = field(formData, "email").trim();
  const password = field(formData, "password");
  const confirm = field(formData, "confirm");

  if (!name) return { status: "error", message: "Enter your name.", email, name };
  if (!emailSchema.safeParse(email).success) {
    return { status: "error", message: "Enter a valid email address.", email, name };
  }
  const problem = await validateNewPassword(password, confirm, { email, name });
  if (problem) return { status: "error", message: problem, email, name };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/today`,
      data: { full_name: name }, // the profiles trigger copies this into profiles.full_name
    },
  });
  if (error) {
    return { status: "error", message: friendly(error, "We couldn't create your account. Try again."), email, name };
  }

  // Same message whether or not the email already had an account (no account enumeration).
  return { status: "success", email };
}

// ─── Email link (passwordless) ────────────────────────────────────────────────

export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email").trim();
  if (!emailSchema.safeParse(email).success) {
    return { status: "error", message: "Enter a valid email address.", email };
  }
  const next = safeRedirectPath(field(formData, "next"));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    return { status: "error", message: friendly(error, "We couldn't send the link. Try again."), email };
  }
  return { status: "success", email };
}

// ─── Forgot / reset password ──────────────────────────────────────────────────

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email").trim();
  if (!emailSchema.safeParse(email).success) {
    return { status: "error", message: "Enter a valid email address.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  if (error && error.code?.startsWith("over_")) {
    return { status: "error", message: friendly(error, ""), email };
  }
  // Always "success": telling people an email isn't registered would leak who has an account.
  return { status: "success", email };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = field(formData, "password");
  const confirm = field(formData, "confirm");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    return { status: "error", message: "Your reset link expired. Request a new one." };
  }
  const email = auth.claims.email as string | undefined;
  const name = auth.claims.user_metadata?.full_name as string | undefined;

  const problem = await validateNewPassword(password, confirm, { email, name });
  if (problem) return { status: "error", message: problem };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: friendly(error, "We couldn't update your password. Try again.") };

  // A reset usually means the old password may be known to someone else: end every other session.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/today");
}
