"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Alert, buttonClass } from "@/components/form";
import { ArrowRight } from "@/components/icons";
import { parseLinkedInHistory } from "@/lib/linkedin-history";
import { importLinkedInHistory, type HistoryResult } from "./history-actions";

const MAX_FILE = 50 * 1024 * 1024;

/**
 * messages.csv and Invitations.csv are read here, in the browser. Only who and when is sent to
 * Conexus; message text and invitation notes never leave the user's computer.
 */
export function HistoryForm() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<HistoryResult | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      if (files.some((f) => f.size > MAX_FILE)) return setResult({ ok: false, message: "That file is bigger than LinkedIn's. Check you picked the right one." });
      const read = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })));
      const parsed = parseLinkedInHistory(read);
      if (!parsed.events.length) {
        return setResult({ ok: false, message: "Those files have no LinkedIn messages or invitations. Choose messages.csv and Invitations.csv." });
      }
      setResult(await importLinkedInHistory(parsed.events));
    });
  }

  if (result?.ok) {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          <p className="font-medium">
            {result.logged === 0
              ? "Your timelines were already up to date."
              : `Added ${result.logged.toLocaleString()} entries to the timelines of ${result.people.toLocaleString()} contacts.`}
          </p>
          {result.requestsMarked > 0 && <p>{result.requestsMarked} people on your To reach list were marked as request sent.</p>}
          {result.notInConexus > 0 && (
            <p>{result.notInConexus.toLocaleString()} people you&apos;ve messaged aren&apos;t in Conexus, so they were left out. Import Connections.csv above to bring them in, then run this again.</p>
          )}
        </Alert>
        <Link href="/today" className="link text-sm">
          Back to Today <ArrowRight />
        </Link>
      </div>
    );
  }

  const names = files.map((f) => f.name).join(" and ");
  return (
    <form onSubmit={submit} className="space-y-4">
      {result && !result.ok && <Alert tone="error">{result.message}</Alert>}
      <label
        htmlFor="history-files"
        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line p-8 text-center hover:border-accent focus-within:border-accent"
      >
        <span className="font-medium">{names || "Choose messages.csv and Invitations.csv"}</span>
        <span className="text-sm text-muted">{names ? "Ready to add" : "Pick both at once, or either one"}</span>
        <input
          id="history-files"
          type="file"
          accept=".csv,text/csv"
          multiple
          className="sr-only"
          onChange={(e) => {
            setResult(null);
            setFiles(Array.from(e.target.files ?? []).slice(0, 4));
          }}
        />
      </label>
      <button type="submit" disabled={pending || !files.length} aria-busy={pending} className={buttonClass}>
        {pending ? "Adding…" : "Add my LinkedIn history"}
      </button>
      <p className="text-xs text-muted">
        Read on your computer: Conexus keeps only who you messaged or invited and when, never what was said. Each
        conversation day becomes one timeline entry, and check-in dates update to your latest message. Running it again
        with a newer download adds only what&apos;s new.
      </p>
    </form>
  );
}
