import { ChevronDown } from "lucide-react";
import { updateAsk } from "@/app/(app)/today/actions";
import type { AskStatus } from "@/lib/asks";
import { RowForm } from "./row-form";
import { SubmitButton } from "./submit-button";

export const smallBtn = "btn";
export const primaryBtn = "btn btn-primary";

/**
 * The buttons that move an open ask along (see applyAskOp in lib/asks.ts).
 * `emphasis`: only the most urgent row on a screen gets the filled button; the rest stay outlined,
 * so one thing reads as "do this next".
 */
export function AskActions({ id, status, emphasis = true, replied = false }: { id: string; status: AskStatus; emphasis?: boolean; replied?: boolean }) {
  const open = status !== "planned";
  const main = emphasis ? primaryBtn : smallBtn;
  // They wrote back (Gmail): the question is how it went, not whether to follow up.
  if (open && replied) {
    return (
      <RowForm action={updateAsk} className="mt-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <SubmitButton name="op" value="won" pendingLabel="Saving…" className={main}>
          They said yes
        </SubmitButton>
        <SubmitButton name="op" value="declined" pendingLabel="Saving…" className={`${smallBtn} btn-ghost`}>
          No luck, close it
        </SubmitButton>
        <SubmitButton name="op" value="followed_up" pendingLabel="Saving…" className={smallBtn}>
          Still talking
        </SubmitButton>
      </RowForm>
    );
  }
  return (
    <RowForm action={updateAsk} className="mt-4 flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {open ? (
        <>
          <SubmitButton name="op" value="followed_up" pendingLabel="Saving…" className={main}>
            I followed up
          </SubmitButton>
          <SubmitButton name="op" value="won" pendingLabel="Saving…" className={smallBtn}>
            They said yes
          </SubmitButton>
          <SubmitButton name="op" value="declined" pendingLabel="Saving…" className={`${smallBtn} btn-ghost`}>
            No luck, close it
          </SubmitButton>
        </>
      ) : (
        <SubmitButton name="op" value="sent" pendingLabel="Saving…" className={main}>
          I sent it
        </SubmitButton>
      )}
      <SnoozeMenu />
    </RowForm>
  );
}

/** Snooze, with a choice of how long. A <details> menu, so it works without JavaScript. */
function SnoozeMenu() {
  return (
    <details className="group relative">
      <summary className="btn btn-ghost list-none [&::-webkit-details-marker]:hidden">
        Snooze
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="menu-pop absolute left-0 z-20 mt-1 flex w-44 flex-col rounded-lg border border-line bg-card p-1 shadow-[var(--shadow-card)]">
        {[
          { days: "1", label: "Until tomorrow" },
          { days: "3", label: "For 3 days" },
          { days: "7", label: "For a week" },
        ].map((o) => (
          <SubmitButton
            key={o.days}
            name="days"
            value={o.days}
            formNoValidate
            pendingLabel="Snoozing…"
            className="rounded-md px-3 py-2 text-left text-sm hover:bg-subtle"
          >
            {o.label}
          </SubmitButton>
        ))}
      </div>
    </details>
  );
}
