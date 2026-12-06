// What a row action (a button on a list row) tells the page when it finishes: a sentence for the
// feedback message, and, for actions that can be taken back, what Undo needs to restore.

export type Undo =
  /** Put an ask back the way it was, and remove the timeline entry the action logged. */
  | { kind: "ask"; id: string; status: string; follow_ups: number; next_action_on: string | null; interaction_id: string | null; unbump_messages?: number }
  /** Remove a timeline entry an action added (e.g. "I reached out"). */
  | { kind: "remove_interaction"; id: string; unbump_messages?: number }
  /** Put back a timeline entry that was deleted. */
  | { kind: "restore_interaction"; contact_id: string; entry_kind: string; summary: string | null; occurred_at: string }
  /** Put a contact back in "Sort your network", as it was. */
  /** Bring a dismissed email back to "Emails to sort". */
  | { kind: "inbound_restore"; id: string }
  /** Bring a dismissed job change back to "New jobs". */
  | { kind: "job_change_restore"; id: string }
  /** Take back a step after someone accepted (thanked, invited to chat, chatted, closed). */
  | { kind: "followup"; id: string; field: "thanked_on" | "chat_invited_on" | "chatted_on" | "followup_closed_on"; interaction_id: string | null; unbump_messages?: number }
  /** Put back a target company that was removed. */
  | { kind: "company_restore"; company: { id: string; name: string; domain: string | null; why: string | null; created_at: string } }
  /** Take back an ask that was just added. */
  | { kind: "remove_ask"; id: string }
  | { kind: "contact_sort"; id: string; cadence_days: number | null; next_touch_on: string | null }
  /** Put a contact's next keep-in-touch date back. */
  | { kind: "contact_touch"; id: string; next_touch_on: string | null }
  /** Put a growth-queue target back in its earlier state (and take back a counted request). */
  | { kind: "target"; id: string; status: string; requested_on: string | null; unbump_request: boolean }
  /** Put back an ask that was deleted, exactly as it was. */
  | {
      kind: "restore_ask";
      ask: {
        id: string;
        contact_id: string;
        kind: string;
        title: string;
        status: string;
        next_action_on: string | null;
        deadline: string | null;
        follow_ups: number;
        closed_at: string | null;
        created_at: string;
      };
    }
  /** Several ask changes made at once ("I sent all"). */
  | { kind: "batch"; items: Extract<Undo, { kind: "ask" }>[]; unbump_messages?: number };

export type ActionResult = {
  ok: boolean;
  message: string;
  undo?: Undo;
  /** Makes every result distinct, so the same message twice still shows. */
  at: number;
};

export const done = (message: string, undo?: Undo): ActionResult => ({ ok: true, message, undo, at: Date.now() });
export const failed = (message = "Couldn't save that. Try again."): ActionResult => ({ ok: false, message, at: Date.now() });
