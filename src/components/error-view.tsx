"use client";

import { useEffect } from "react";

/** What people see when a page fails: plain words, a retry, and a code to quote if they report it. */
export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest: unknown }).digest) : null;
  useEffect(() => {
    console.error("[client-error]", error);
  }, [error]);
  return (
    <section className="card mx-auto my-10 max-w-lg p-6 sm:p-8" role="alert">
      <h1 className="page-title text-2xl">Something went wrong</h1>
      <p className="mt-2 text-muted">This page didn&apos;t load. Your data is safe. Try again, and if it keeps happening, sign out and back in.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={retry} className="btn btn-primary">
          Try again
        </button>
        <a href="/today" className="btn">
          Go to Today
        </a>
      </div>
      {digest && <p className="mt-6 text-xs text-muted">Error code: {digest}</p>}
    </section>
  );
}
