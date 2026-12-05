import { updateAsk } from "@/app/(app)/today/actions";
import type { AskStatus } from "@/lib/asks";
import { SubmitButton } from "./submit-button";

export const smallBtn = "btn";
export const primaryBtn = "btn btn-primary";

/** The buttons that move an open ask along (see applyAskOp in lib/asks.ts). Works without JavaScript. */
export function AskActions({ id, status }: { id: string; status: AskStatus }) {
  const open = status !== "planned";
  return (
    <form action={updateAsk} className="mt-3 flex flex-wrap gap-2">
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
