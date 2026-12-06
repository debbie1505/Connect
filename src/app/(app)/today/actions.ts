"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult, type Undo } from "@/lib/action-result";
import { addDays, formatDay } from "@/lib/dates";
import { applyAskOp, ASK_KIND_LABEL, fitDeadline, type AskOp, type AskStatus } from "@/lib/asks";
import { quickAddSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// Every action re-validates its input: a server action is a public HTTP endpoint, and the form's
// own checks can be skipped. RLS stops cross-user writes no matter what; Zod stops bad data.

export type QuickAddState = { status: "idle" | "success" | "error"; message?: string };

export async function quickAddContact(_prev: QuickAddState, formData: FormData): Promise<QuickAddState> {
  const parsed = quickAddSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { ask_kind, ask_detail, ask_deadline, ...contact } = parsed.data;

  const supabase = await createClient();
  const { data: created, error } = await supabase.from("contacts").insert(contact).select("id").single();
  if (error || !created) return { status: "error", message: "Couldn't save that contact. Try again." };

  if (ask_kind) {
    const { today } = await userNow();
    const label = ASK_KIND_LABEL[ask_kind];
    const title = ask_detail ?? (contact.company ? `${label} at ${contact.company}` : `${label} from ${contact.full_name}`);
    const { error: askError } = await supabase
      .from("asks")
      .insert({ contact_id: created.id, kind: ask_kind, title, next_action_on: today, deadline: ask_deadline });
    if (askError) return { status: "error", message: "Saved the contact, but not the ask. Add it again." };
  }

  refresh();
  return { status: "success", message: `Added ${contact.full_name}.` };
}

// ─── Asks ─────────────────────────────────────────────────────────────────────

const askOpSchema = z.object({
  id: z.uuid(),
  op: z.enum(["sent", "followed_up", "snooze", "won", "declined"]),
  /** Snooze length, from the Snooze menu. */
  days: z.enum(["1", "3", "7"]).transform(Number).optional(),
});

/** Moves an ask along from a button on its row. Reports what happened, with Undo. */
export async function updateAsk(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  // The Snooze menu's buttons send only `days`; that alone means "snooze".
  const rawDays = formData.get("days") ?? undefined;
  const parsed = askOpSchema.safeParse({ id: formData.get("id"), op: formData.get("op") ?? (rawDays ? "snooze" : null), days: rawDays });
  if (!parsed.success) return failed();
  const { id, op, days } = parsed.data;

  const supabase = await createClient();
  const { data: ask } = await supabase
    .from("asks")
    .select("contact_id, title, status, follow_ups, next_action_on, deadline, contact:contacts(full_name)")
    .eq("id", id)
    .is("closed_at", null)
    .maybeSingle<{
      contact_id: string;
      title: string;
      status: AskStatus;
      follow_ups: number;
      next_action_on: string | null;
      deadline: string | null;
      contact: { full_name: string } | null;
    }>();
  if (!ask) return failed("That ask was already updated. Refresh to see the latest.");

  const { today } = await userNow();
  const next = applyAskOp(ask, op as AskOp, today, ask.title);
  if (op === "snooze" && days) next.next_action_on = addDays(today, days);
  // A deadline pulls the next follow-up earlier (a snooze is the user's choice: left as is).
  else next.next_action_on = fitDeadline(next.next_action_on, ask.deadline, next.status, today);

  let interactionId: string | null = null;
  if (next.log) {
    const { data: logged } = await supabase
      .from("interactions")
      .insert({ contact_id: ask.contact_id, ...next.log })
      .select("id")
      .single();
    interactionId = logged?.id ?? null;
  }
  const { error } = await supabase
    .from("asks")
    .update({
      status: next.status,
      follow_ups: next.follow_ups,
      next_action_on: next.next_action_on,
      closed_at: next.closed ? new Date().toISOString() : null,
      // Acting on the ask settles any reply Gmail flagged; a later reply flags it again.
      replied_at: null,
    })
    .eq("id", id);
  if (error) {
    if (interactionId) await supabase.from("interactions").delete().eq("id", interactionId);
    return failed();
  }

  // Sending the ask or a follow-up is outreach: it counts toward today's goal without a tap.
  const counts = op === "sent" || op === "followed_up";
  if (counts) await countMessages(supabase, today, 1);

  refresh();
  const name = ask.contact?.full_name ?? "them";
  const when = next.next_action_on ? formatDay(next.next_action_on) : "";
  const undo = {
    kind: "ask" as const,
    id,
    status: ask.status,
    follow_ups: ask.follow_ups,
    next_action_on: ask.next_action_on,
    interaction_id: interactionId,
    ...(counts ? { unbump_messages: 1 } : {}),
  };
  const message = {
    sent: `Marked as sent to ${name}. Follow up on ${when}.`,
    followed_up: `Logged your follow-up with ${name}. Next check on ${when}.`,
    snooze: `Snoozed until ${when}.`,
    won: `${name} said yes. Ask closed as a win.`,
    declined: `Closed the ask with ${name}.`,
  }[op];
  return done(message, undo);
}

/** "I sent all N": marks several planned asks as sent at once, with one Undo for the lot. */
export async function markAllSent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ids = z.array(z.uuid()).min(1).max(30).safeParse(formData.getAll("id"));
  if (!ids.success) return failed();
  const supabase = await createClient();
  const { data: asks } = await supabase
    .from("asks")
    .select("id, contact_id, title, status, follow_ups, next_action_on, deadline")
    .in("id", ids.data)
    .eq("status", "planned")
    .is("closed_at", null);
  if (!asks?.length) return failed("Those asks were already updated. Refresh to see the latest.");

  const { today } = await userNow();
  const undos: Extract<Undo, { kind: "ask" }>[] = [];
  for (const ask of asks) {
    const next = applyAskOp(ask as typeof ask & { status: AskStatus }, "sent", today, ask.title);
    next.next_action_on = fitDeadline(next.next_action_on, ask.deadline, next.status, today);
    let interactionId: string | null = null;
    if (next.log) {
      const { data: logged } = await supabase
        .from("interactions")
        .insert({ contact_id: ask.contact_id, ...next.log })
        .select("id")
        .single();
      interactionId = logged?.id ?? null;
    }
    const { error } = await supabase
      .from("asks")
      .update({ status: next.status, follow_ups: next.follow_ups, next_action_on: next.next_action_on })
      .eq("id", ask.id);
    if (error) {
      if (interactionId) await supabase.from("interactions").delete().eq("id", interactionId);
      continue;
    }
    undos.push({ kind: "ask", id: ask.id, status: ask.status, follow_ups: ask.follow_ups, next_action_on: ask.next_action_on, interaction_id: interactionId });
  }
  if (!undos.length) return failed();
  await countMessages(supabase, today, undos.length);
  refresh();
  const missed = asks.length - undos.length;
  return done(
    `Marked ${undos.length} ${undos.length === 1 ? "ask" : "asks"} as sent.${missed ? ` ${missed} couldn't be saved; try those again.` : ""}`,
    { kind: "batch", items: undos, unbump_messages: undos.length },
  );
}

// ─── Reconnect ────────────────────────────────────────────────────────────────

const touchSchema = z.object({ id: z.uuid(), op: z.enum(["touched", "snooze"]) });

export async function touchContact(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = touchSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return failed();
  const supabase = await createClient();
  const { data: contact } = await supabase
    .from("contacts")
    .select("full_name, next_touch_on")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!contact) return failed("That contact no longer exists.");

  if (parsed.data.op === "touched") {
    // The interactions trigger moves last_touch_at and reschedules next_touch_on.
    const { data: logged, error } = await supabase
      .from("interactions")
      .insert({ contact_id: parsed.data.id, kind: "message", summary: "Checked in" })
      .select("id")
      .single();
    if (error || !logged) return failed();
    const { today } = await userNow();
    await countMessages(supabase, today, 1);
    refresh();
    return done(`Logged a check-in with ${contact.full_name}.`, { kind: "remove_interaction", id: logged.id, unbump_messages: 1 });
  }

  const { today } = await userNow();
  const { error } = await supabase.from("contacts").update({ next_touch_on: addDays(today, 7) }).eq("id", parsed.data.id);
  if (error) return failed();
  refresh();
  return done(`${contact.full_name} moved to next week.`, {
    kind: "contact_touch",
    id: parsed.data.id,
    next_touch_on: contact.next_touch_on,
  });
}

// ─── Daily outreach ───────────────────────────────────────────────────────────

const COUNTER_LABEL = { requests: "Connection requests", messages: "Messages sent", accepts: "Requests accepted" } as const;

const bumpSchema = z.object({
  field: z.enum(["requests", "messages", "accepts"]),
  delta: z.enum(["1", "-1"]).transform(Number),
});

export async function bumpOutreach(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = bumpSchema.safeParse({ field: formData.get("field"), delta: formData.get("delta") });
  if (!parsed.success) return failed();
  const { today } = await userNow();
  const supabase = await createClient();
  const { error } = await supabase.rpc("bump_daily_log", { p_day: today, p_field: parsed.data.field, p_delta: parsed.data.delta });
  if (error) return failed();
  const { data: log } = await supabase.from("daily_logs").select(parsed.data.field).eq("day", today).maybeSingle();
  refresh();
  const n = (log as Record<string, number> | null)?.[parsed.data.field] ?? 0;
  return done(`${COUNTER_LABEL[parsed.data.field]} today: ${n}.`);
}

const goalSchema = z.object({ daily_goal: z.coerce.number().int().min(1).max(100) });

export async function setDailyGoal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = goalSchema.safeParse({ daily_goal: formData.get("daily_goal") });
  if (!parsed.success) return failed("Enter a goal between 1 and 100.");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return failed();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", auth.claims.sub);
  if (error) return failed();
  refresh();
  return done(`Saved. Your goal is ${parsed.data.daily_goal} a day.`);
}

/** Adds sent messages to today's outreach count (asks, follow-ups, check-ins mark themselves). */
async function countMessages(supabase: Awaited<ReturnType<typeof createClient>>, today: string, n: number) {
  if (n > 0) await supabase.rpc("bump_daily_log", { p_day: today, p_field: "messages", p_delta: n });
}

// ─── Sort your network ────────────────────────────────────────────────────────

const sortSchema = z.object({ id: z.uuid(), choice: z.enum(["keep", "later", "skip"]) });
/** "Keep in touch": check in every two months, the first time next week. */
const KEEP_CADENCE = 60;
const KEEP_FIRST_IN = 7;

export async function sortContact(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = sortSchema.safeParse({ id: formData.get("id"), choice: formData.get("choice") });
  if (!parsed.success) return failed();
  const { id, choice } = parsed.data;
  const supabase = await createClient();
  const { data: contact } = await supabase.from("contacts").select("full_name, cadence_days, next_touch_on").eq("id", id).maybeSingle();
  if (!contact) return failed("That contact no longer exists.");
  const undo = { kind: "contact_sort" as const, id, cadence_days: contact.cadence_days, next_touch_on: contact.next_touch_on };
  const sorted = { sort_status: choice, sorted_at: new Date().toISOString() };

  if (choice === "keep") {
    // Setting the cadence schedules a check-in a full cadence away (trigger); then bring the first one closer.
    const { today } = await userNow();
    const { error } = await supabase.from("contacts").update({ ...sorted, cadence_days: KEEP_CADENCE }).eq("id", id);
    if (error) return failed();
    await supabase.from("contacts").update({ next_touch_on: addDays(today, KEEP_FIRST_IN) }).eq("id", id);
    refresh();
    return done(`Keeping in touch with ${contact.full_name}. First check-in on ${formatDay(addDays(today, KEEP_FIRST_IN))}.`, undo);
  }
  const { error } = await supabase.from("contacts").update(sorted).eq("id", id);
  if (error) return failed();
  refresh();
  return done(choice === "later" ? `We'll ask about ${contact.full_name} again next month.` : `Skipped ${contact.full_name}.`, undo);
}
