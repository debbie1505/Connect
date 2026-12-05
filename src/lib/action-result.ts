// What a row action (a button on a list row) tells the page when it finishes: a sentence for the
// feedback message, and, for actions that can be taken back, what Undo needs to restore.

export type Undo =
  /** Put an ask back the way it was, and remove the timeline entry the action logged. */
  | { kind: "ask"; id: string; status: string; follow_ups: number; next_action_on: string | null; interaction_id: string | null }
  /** Remove a timeline entry an action added (e.g. "I reached out"). */
  | { kind: "remove_interaction"; id: string }
  /** Put back a timeline entry that was deleted. */
  | { kind: "restore_interaction"; contact_id: string; entry_kind: string; summary: string | null; occurred_at: string }
  /** Put a contact's next keep-in-touch date back. */
  | { kind: "contact_touch"; id: string; next_touch_on: string | null }
  /** Put a growth-queue target back in its earlier state (and take back a counted request). */
  | { kind: "target"; id: string; status: string; requested_on: string | null; unbump_request: boolean }
  /** Several ask changes made at once ("I sent all"). */
  | { kind: "batch"; items: Extract<Undo, { kind: "ask" }>[] };

export type ActionResult = {
  ok: boolean;
  message: string;
  undo?: Undo;
  /** Makes every result distinct, so the same message twice still shows. */
  at: number;
};

export const done = (message: string, undo?: Undo): ActionResult => ({ ok: true, message, undo, at: Date.now() });
export const failed = (message = "Couldn't save that. Try again."): ActionResult => ({ ok: false, message, at: Date.now() });
