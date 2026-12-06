"use client";

import { useState, useTransition } from "react";
import { finishSetup } from "./actions";

/** "Skip setup": marks setup done, then a full page load of Today (see finish() in actions.ts). */
export function SkipSetup({ label, className }: { label: string; className: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        className={className}
        onClick={() =>
          start(async () => {
            const result = await finishSetup();
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load on purpose: the router can reuse a stale app shell
            if (result && "done" in result) window.location.assign("/today");
            else setError(result?.error ?? "Couldn't skip setup. Try again.");
          })
        }
      >
        {pending ? "Skipping…" : label}
      </button>
      {error && (
        <span role="alert" className="text-sm text-danger-ink">
          {error}
        </span>
      )}
    </>
  );
}
