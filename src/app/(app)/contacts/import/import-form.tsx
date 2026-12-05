"use client";

import { ArrowRight } from "@/components/icons";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, buttonClass } from "@/components/form";
import { importLinkedIn, type ImportState } from "../actions";

/** `next`: where to go after a successful import (first-run setup). Defaults to Contacts and Today. */
export function ImportForm({ next }: { next?: { href: string; label: string } } = {}) {
  const [state, action, pending] = useActionState<ImportState, FormData>(importLinkedIn, { status: "idle" });
  const [fileName, setFileName] = useState("");

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          <p className="font-medium">
            {state.added === 0 ? "Everyone was already in Conexus." : `Imported ${state.added.toLocaleString()} new contacts.`}
          </p>
          {state.alreadyHad > 0 && (
            <p>
              {state.alreadyHad.toLocaleString()} were already here.
              {state.changed > 0
                ? ` ${state.changed.toLocaleString()} of them changed jobs: we updated their details and listed them on Today so you can congratulate them.`
                : " Nothing else changed."}
            </p>
          )}
          {state.skipped > 0 && <p>{state.skipped.toLocaleString()} rows were skipped (duplicates or missing a name).</p>}
        </Alert>
        {next ? (
          <Link href={next.href} className={buttonClass}>
            {next.label} <ArrowRight />
          </Link>
        ) : (
        <div className="flex gap-4 text-sm">
          <Link href="/contacts?filter=linkedin&sort=added" className="link">
            See imported contacts <ArrowRight />
          </Link>
          <Link href="/today" className="text-muted hover:opacity-100">
            Back to Today
          </Link>
        </div>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <label
        htmlFor="file"
        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-8 text-center hover:border-accent focus-within:border-accent"
      >
        <span className="font-medium">{fileName || "Choose Connections.csv"}</span>
        <span className="text-sm text-muted">{fileName ? "Ready to import" : "CSV file, up to 4 MB"}</span>
        <input
          id="file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          required
          className="sr-only"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
        />
      </label>
      <button type="submit" disabled={pending || !fileName} className={buttonClass}>
        {pending ? "Importing…" : "Import connections"}
      </button>
      <p className="text-xs text-muted">
        Re-importing is safe: anyone already in Conexus is matched by their LinkedIn profile, never duplicated. If someone has changed jobs since, we update their company and role and tell you on Today. Re-import every month or two to catch the news.
      </p>
    </form>
  );
}
