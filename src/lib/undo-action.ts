"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// Undo is a public endpoint like any server action: the payload is validated, and RLS limits every
// write to the signed-in user's own rows, so a forged payload can only touch the caller's data.

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const askUndo = z.object({
  kind: z.literal("ask"),
  id: z.uuid(),
  status: z.enum(["planned", "asked", "following_up", "won", "declined"]),
  follow_ups: z.number().int().min(0).max(100),
  next_action_on: day.nullable(),
  interaction_id: z.uuid().nullable(),
});
type AskUndo = z.infer<typeof askUndo>;

const undoSchema = z.discriminatedUnion("kind", [
  askUndo,
  z.object({ kind: z.literal("batch"), items: z.array(askUndo).min(1).max(30) }),
  z.object({ kind: z.literal("remove_interaction"), id: z.uuid() }),
  z.object({
    kind: z.literal("restore_interaction"),
    contact_id: z.uuid(),
    entry_kind: z.enum(["message", "call", "meeting", "email", "connection_request", "event", "comment", "note"]),
    summary: z.string().max(2000).nullable(),
    occurred_at: z.iso.datetime({ offset: true }),
  }),
  z.object({ kind: z.literal("contact_touch"), id: z.uuid(), next_touch_on: day.nullable() }),
  z.object({
    kind: z.literal("target"),
    id: z.uuid(),
    status: z.enum(["queued", "requested", "connected", "dropped"]),
    requested_on: day.nullable(),
    unbump_request: z.boolean(),
  }),
]);

export async function undoAction(input: unknown): Promise<ActionResult> {
  const parsed = undoSchema.safeParse(input);
  if (!parsed.success) return failed("Couldn't undo that.");
  const u = parsed.data;
  const supabase = await createClient();

  let error: unknown = null;
  switch (u.kind) {
    case "ask":
      error = await restoreAsk(supabase, u);
      break;
    case "batch":
      for (const item of u.items) error = (await restoreAsk(supabase, item)) ?? error;
      break;
    case "remove_interaction":
      ({ error } = await supabase.from("interactions").delete().eq("id", u.id));
      break;
    case "restore_interaction":
      ({ error } = await supabase
        .from("interactions")
        .insert({ contact_id: u.contact_id, kind: u.entry_kind, summary: u.summary, occurred_at: u.occurred_at }));
      break;
    case "contact_touch":
      ({ error } = await supabase.from("contacts").update({ next_touch_on: u.next_touch_on }).eq("id", u.id));
      break;
    case "target": {
      ({ error } = await supabase.from("targets").update({ status: u.status, requested_on: u.requested_on }).eq("id", u.id));
      if (!error && u.unbump_request) {
        const { today } = await userNow();
        await supabase.rpc("bump_daily_log", { p_day: today, p_field: "requests", p_delta: -1 });
      }
      break;
    }
  }
  if (error) return failed("Couldn't undo that. Try again.");
  refresh();
  return done("Undone.");
}

async function restoreAsk(supabase: Awaited<ReturnType<typeof createClient>>, u: AskUndo) {
  const { error } = await supabase
    .from("asks")
    .update({ status: u.status, follow_ups: u.follow_ups, next_action_on: u.next_action_on, closed_at: null })
    .eq("id", u.id);
  if (!error && u.interaction_id) await supabase.from("interactions").delete().eq("id", u.interaction_id);
  return error;
}
