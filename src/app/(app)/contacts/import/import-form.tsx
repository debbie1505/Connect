"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, buttonClass } from "@/components/form";
import { importLinkedIn, type ImportState } from "../actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importLinkedIn, { status: "idle" });
  const [fileName, setFileName] = useState("");

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          <p className="font-medium">
            {state.added === 0 ? "Everyone was already in Connect." : `Imported ${state.added.toLocaleString()} new contacts.`}
          </p>
          {state.alreadyHad > 0 && <p>{state.alreadyHad.toLocaleString()} were already here, so we left them as they were.</p>}
          {state.skipped > 0 && <p>{state.skipped.toLocaleString()} rows were skipped (duplicates or missing a name).</p>}
        </Alert>
        <div className="flex gap-4 text-sm">
          <Link href="/contacts?filter=linkedin&sort=added" className="font-medium text-indigo-600 hover:underline">
            See imported contacts →
          </Link>
          <Link href="/today" className="opacity-70 hover:opacity-100">
            Back to Today
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <label
        htmlFor="file"
        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-black/15 p-8 text-center hover:border-indigo-500 focus-within:border-indigo-500 dark:border-white/20"
      >
        <span className="font-medium">{fileName || "Choose Connections.csv"}</span>
        <span className="text-sm opacity-60">{fileName ? "Ready to import" : "CSV file, up to 4 MB"}</span>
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
      <p className="text-xs opacity-60">
        Re-importing is safe: anyone already in Connect is matched by their LinkedIn profile and left unchanged.
      </p>
    </form>
  );
}
