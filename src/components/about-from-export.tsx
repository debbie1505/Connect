"use client";

import { useState } from "react";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { fillAboutFromExport } from "@/lib/ai/actions";

/**
 * About you from LinkedIn's data download: no Village account needed. Reads only name, headline,
 * About, location, jobs and schools (never the address or birth date in Profile.csv).
 */
export function AboutFromExport() {
  const [names, setNames] = useState<string[]>([]);
  return (
    <RowForm action={fillAboutFromExport} motion={false} className="flex flex-col gap-2 rounded-lg bg-subtle px-4 py-4">
      <p className="label">Fill this in from your LinkedIn download</p>
      <p id="profile-files-hint" className="text-sm text-muted">
        If your LinkedIn data download has Profile.csv, Positions.csv or Education.csv, choose them here. Only your name,
        headline, About, location, jobs and schools are read and sent to Claude, Anthropic&apos;s AI. Uses 1 AI use and replaces
        what&apos;s below.
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <label className="btn cursor-pointer bg-card has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent/20">
          {names.length ? `${names.length} ${names.length === 1 ? "file" : "files"} chosen` : "Choose files"}
          <input
            id="profile-files"
            name="files"
            type="file"
            accept=".csv,text/csv"
            multiple
            required
            aria-describedby="profile-files-hint"
            className="sr-only"
            onChange={(e) => setNames(Array.from(e.target.files ?? []).map((f) => f.name))}
          />
        </label>
        <SubmitButton pendingLabel="Filling in…" disabled={!names.length} className="btn">
          Fill in
        </SubmitButton>
      </div>
      {names.length > 0 && <p className="text-sm text-muted">{names.join(", ")}</p>}
    </RowForm>
  );
}
