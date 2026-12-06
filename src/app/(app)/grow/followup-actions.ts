"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// After someone accepts: thank them, invite them to a short chat, have the chat. Each step logs on
// their timeline (messages count toward today's goal), and can be undone.

const STEPS = {
  thanked: { field: "thanked_on", log: { kind: "message", summary: "Thanked them for connecting" }, counts: true },
  chat_invited: { field: "chat_invited_on", log: { kind: "message", summary: "Invited them to a short chat" }, counts: true },
  chatted: { field: "chatted_on", log: { kind: "meeting", summary: "First chat" }, counts: false },
  close: { field: "followup_closed_on", log: null, counts: false },
} as const;
export type FollowupStep = keyof typeof STEPS;

const input = z.object({ id: z.uuid(), step: z.enum(["thanked", "chat_invited", "chatted", "close"]) });

export async function advanceConnection(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = input.safeParse({ id: formData.get("id"), step: formData.get("step") });
  if (!parsed.success) return failed();
  return recordStep(parsed.data.id, parsed.data.step);
}

/** Also used when an AI draft for a new connection is marked sent. */
export async function recordStep(id: string, step: FollowupStep): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: t } = await supabase.from("targets").select("full_name, contact_id, status").eq("id", id).maybeSingle();
  if (!t || t.status !== "connected") return failed("That connection was already updated. Refresh to see the latest.");
  const s = STEPS[step];
  const { today } = await userNow();

  let interactionId: string | null = null;
  if (s.log && t.contact_id) {
    const { data } = await supabase.from("interactions").insert({ contact_id: t.contact_id, ...s.log }).select("id").single();
    interactionId = data?.id ?? null;
  }
  const { error } = await supabase.from("targets").update({ [s.field]: today }).eq("id", id);
  if (error) {
    if (interactionId) await supabase.from("interactions").delete().eq("id", interactionId);
    return failed();
  }
  if (s.counts) await supabase.rpc("bump_daily_log", { p_day: today, p_field: "messages", p_delta: 1 });
  refresh();

  const first = t.full_name.split(" ")[0];
  const message = {
    thanked: `Thanked ${first}. Next: invite them to a short chat.`,
    chat_invited: `Chat invite to ${first} logged. Mark it when you've talked.`,
    chatted: `First chat with ${first} logged. They're a real connection now.`,
    close: `Done with ${first}'s follow-up. They stay in your contacts.`,
  }[step];
  return done(message, { kind: "followup", id, field: s.field, interaction_id: interactionId, unbump_messages: s.counts ? 1 : 0 });
}
