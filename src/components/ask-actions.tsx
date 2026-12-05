import { updateAsk } from "@/app/(app)/today/actions";
import type { AskStatus } from "@/lib/asks";
import { SubmitButton } from "./submit-button";

export const smallBtn =
  "rounded-md border border-black/15 px-2.5 py-1 text-sm hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10";
export const primaryBtn =
  "rounded-md bg-indigo-600 px-2.5 py-1 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50";

/** The buttons that move an open ask along (see applyAskOp in lib/asks.ts). Works without JavaScript. */
export function AskActions({ id, status }: { id: string; status: AskStatus }) {
  const open = status !== "planned";
  return (
    <form action={updateAsk} className="mt-2 flex flex-wrap gap-2">
      <input type="hidden" name="id" value={id} />
      {open ? (
        <>
          <SubmitButton name="op" value="followed_up" pendingLabel="Saving…" className={primaryBtn}>
            I followed up
          </SubmitButton>
          <SubmitButton name="op" value="won" pendingLabel="Saving…" className={smallBtn}>
            They said yes
          </SubmitButton>
          <SubmitButton name="op" value="declined" pendingLabel="Saving…" className={smallBtn}>
            Close
          </SubmitButton>
        </>
      ) : (
        <SubmitButton name="op" value="sent" pendingLabel="Saving…" className={primaryBtn}>
          I sent it
        </SubmitButton>
      )}
      <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={smallBtn}>
        Snooze 3 days
      </SubmitButton>
    </form>
  );
}
