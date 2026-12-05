import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Alert } from "@/components/form";
import { LoginForms } from "./login-forms";

export const metadata: Metadata = { title: "Sign in · Connect" };

// The heading is static and prerendered; only the part that reads the URL renders per request.
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <div>
        <h1 className="display text-[2.75rem] leading-none text-balance">Sign in</h1>
        <p className="mt-1 text-sm text-muted">
          New to Connect?{" "}
          <Link href="/signup" className="text-track hover:underline">
            Create an account
          </Link>
        </p>
      </div>
      <Suspense fallback={<LoginForms />}>
        <LoginBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LoginBody({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, error } = await searchParams;
  return (
    <>
      {error && <Alert tone="error">That link expired or was already used. Request a new one.</Alert>}
      <LoginForms next={typeof next === "string" ? next : undefined} />
    </>
  );
}
