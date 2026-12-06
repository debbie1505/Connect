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
  unbump_messages: z.number().int().min(0).max(30).optional(),
});
type AskUndo = z.infer<typeof askUndo>;

const undoSchema = z.discriminatedUnion("kind", [
  askUndo,
  z.object({ kind: z.literal("batch"), items: z.array(askUndo).min(1).max(30), unbump_messages: z.number().int().min(0).max(30).optional() }),
  z.object({ kind: z.literal("remove_interaction"), id: z.uuid(), unbump_messages: z.number().int().min(0).max(30).optional() }),
  z.object({
    kind: z.literal("restore_interaction"),
    contact_id: z.uuid(),
    entry_kind: z.enum(["message", "call", "meeting", "email", "connection_request", "event", "comment", "note"]),
    summary: z.string().max(2000).nullable(),
    occurred_at: z.iso.datetime({ offset: true }),
  }),
  z.object({
    kind: z.literal("restore_ask"),
    ask: z.object({
      id: z.uuid(),
      contact_id: z.uuid(),
      kind: z.enum(["referral", "intro", "advice", "partnership", "hire", "other"]),
      title: z.string().min(1).max(300),
      status: z.enum(["planned", "asked", "following_up", "won", "declined"]),
      next_action_on: day.nullable(),
      deadline: day.nullable(),
      follow_ups: z.number().int().min(0).max(100),
      closed_at: z.iso.datetime({ offset: true }).nullable(),
      created_at: z.iso.datetime({ offset: true }),
    }),
  }),
  z.object({ kind: z.literal("inbound_restore"), id: z.uuid() }),
  z.object({ kind: z.literal("job_change_restore"), id: z.uuid() }),
  z.object({ kind: z.literal("remove_ask"), id: z.uuid() }),
  z.object({
    kind: z.literal("company_restore"),
    company: z.object({
      id: z.uuid(),
      name: z.string().min(1).max(120),
      domain: z.string().max(253).nullable(),
      why: z.string().max(300).nullable(),
      created_at: z.iso.datetime({ offset: true }),
    }),
  }),
  z.object({
    kind: z.literal("followup"),
    id: z.uuid(),
    field: z.enum(["thanked_on", "chat_invited_on", "chatted_on", "followup_closed_on"]),
    interaction_id: z.uuid().nullable(),
    unbump_messages: z.number().int().min(0).max(1).optional(),
  }),
  z.object({ kind: z.literal("contact_sort"), id: z.uuid(), cadence_days: z.number().int().min(1).max(365).nullable(), next_touch_on: day.nullable() }),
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
    case "restore_ask":
      ({ error } = await supabase.from("asks").insert(u.ask));
      break;
    case "remove_ask":
      ({ error } = await supabase.from("asks").delete().eq("id", u.id));
      break;
    case "company_restore":
      ({ error } = await supabase.from("target_companies").insert(u.company));
      break;
    case "followup":
      ({ error } = await supabase.from("targets").update({ [u.field]: null }).eq("id", u.id));
      if (!error && u.interaction_id) await supabase.from("interactions").delete().eq("id", u.interaction_id);
      break;
    case "job_change_restore":
      ({ error } = await supabase.from("job_changes").update({ status: "new" }).eq("id", u.id).eq("status", "dismissed"));
      break;
    case "inbound_restore":
      ({ error } = await supabase.from("inbound_emails").update({ status: "unmatched" }).eq("id", u.id).eq("status", "dismissed"));
      break;
    case "contact_sort":
      // Cadence first (its trigger reschedules), then the exact date it had.
      ({ error } = await supabase.from("contacts").update({ sort_status: null, sorted_at: null, cadence_days: u.cadence_days }).eq("id", u.id));
      if (!error) ({ error } = await supabase.from("contacts").update({ next_touch_on: u.next_touch_on }).eq("id", u.id));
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
  // Take back what the action counted toward today's outreach goal.
  const unbump = "unbump_messages" in u ? (u.unbump_messages ?? 0) : 0;
  if (unbump > 0) {
    const { today } = await userNow();
    await supabase.rpc("bump_daily_log", { p_day: today, p_field: "messages", p_delta: -unbump });
  }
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
