"use client";

import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { SubmitButton } from "./submit-button";

/**
 * One press for something done on LinkedIn: open the profile in a new tab and submit the form that
 * records it (e.g. "request sent"), so there's no separate "I did it" step. The form's Undo covers
 * the times it doesn't get sent.
 */
export function OpenAndMark({
  href,
  name,
  value,
  className,
  children,
}: {
  href: string;
  name: string;
  value: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <SubmitButton
      name={name}
      value={value}
      pendingLabel="Saving…"
      className={className}
      // Opened in the click itself, so browsers don't treat it as a popup.
      onClick={() => window.open(href, "_blank", "noopener,noreferrer")}
    >
      {children}
      <ExternalLink aria-hidden className="size-4" />
      <span className="sr-only"> (opens LinkedIn in a new tab)</span>
    </SubmitButton>
  );
}
