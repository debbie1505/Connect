"use server";

import { recordStep } from "@/app/(app)/grow/followup-actions";
import { z } from "zod";
import { refresh } from "next/cache";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { touchContact, updateAsk } from "@/app/(app)/today/actions";
import { updateTarget } from "@/app/(app)/grow/actions";

// "Copy and mark sent" in the draft panel: one press copies the draft (in the browser) and records
// that the message went out, with the same effect (and Undo) as the matching button on Today.

const input = z.object({
  subject: z.enum(["contact", "target"]),
  id: z.uuid(),
  purpose: z.string().regex(/^(check_in|note|(ask|thanks|congrats|welcome|chat):[0-9a-f-]{36})$/),
});

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

export async function markDraftSent(raw: unknown): Promise<ActionResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return failed();
  const { subject, id, purpose } = parsed.data;

  if (subject === "target") {
    if (purpose !== "note") return failed();
    return updateTarget(null, form({ id, op: "requested" }));
  }
  if (purpose === "check_in") return touchContact(null, form({ id, op: "touched" }));
  if (purpose === "note") return failed();

  const supabase = await createClient();
  if (purpose.startsWith("congrats:")) return markCongratulated(supabase, id, purpose.slice("congrats:".length));
  if (purpose.startsWith("welcome:") || purpose.startsWith("chat:")) {
    const [kind, targetId] = purpose.split(":") as ["welcome" | "chat", string];
    const { data: t } = await supabase.from("targets").select("id").eq("id", targetId).eq("contact_id", id).maybeSingle();
    if (!t) return failed("Couldn't find that connection.");
    return recordStep(targetId, kind === "welcome" ? "thanked" : "chat_invited");
  }

  const [kind, askId] = purpose.split(":") as ["ask" | "thanks", string];
  const { data: ask } = await supabase
    .from("asks")
    .select("id, title, status")
    .eq("id", askId)
    .eq("contact_id", id)
    .maybeSingle<{ id: string; title: string; status: string }>();
  if (!ask) return failed("That ask was closed or deleted.");

  if (kind === "ask") {
    if (ask.status === "won" || ask.status === "declined") return failed("That ask is already closed.");
    return updateAsk(null, form({ id: ask.id, op: ask.status === "planned" ? "sent" : "followed_up" }));
  }

  // A thank-you: log it on their timeline and count it as a message sent today.
  const { data: logged, error } = await supabase
    .from("interactions")
    .insert({ contact_id: id, kind: "message", summary: `Said thank you: ${ask.title}` })
    .select("id")
    .single();
  if (error || !logged) return failed();
  const { today } = await userNow();
  await supabase.rpc("bump_daily_log", { p_day: today, p_field: "messages", p_delta: 1 });
  refresh();
  return done("Logged your thank-you.", { kind: "remove_interaction", id: logged.id, unbump_messages: 1 });
}

/** A congratulations on a new job: log it, count it, and take it off Today's "New jobs" list. */
async function markCongratulated(supabase: Awaited<ReturnType<typeof createClient>>, contactId: string, changeId: string): Promise<ActionResult> {
  const { data: change } = await supabase
    .from("job_changes")
    .select("new_company, new_role")
    .eq("id", changeId)
    .eq("contact_id", contactId)
    .maybeSingle<{ new_company: string | null; new_role: string | null }>();
  if (!change) return failed("Couldn't find that job change.");
  const job = [change.new_role, change.new_company].filter(Boolean).join(" at ");
  const { data: logged, error } = await supabase
    .from("interactions")
    .insert({ contact_id: contactId, kind: "message", summary: job ? `Congratulated them on ${job}` : "Congratulated them on their new job" })
    .select("id")
    .single();
  if (error || !logged) return failed();
  await supabase.from("job_changes").update({ status: "congratulated" }).eq("id", changeId);
  const { today } = await userNow();
  await supabase.rpc("bump_daily_log", { p_day: today, p_field: "messages", p_delta: 1 });
  refresh();
  return done("Logged your congratulations.", { kind: "remove_interaction", id: logged.id, unbump_messages: 1 });
}
