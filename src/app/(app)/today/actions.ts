"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { addDays } from "@/lib/dates";
import { applyAskOp, ASK_KINDS, ASK_KIND_LABEL, type AskOp } from "@/lib/asks";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// Every action re-validates its input: a server action is a public HTTP endpoint, and the form's
// own checks can be skipped. RLS stops cross-user writes no matter what; Zod stops bad data.

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null);

// ─── Quick add ────────────────────────────────────────────────────────────────

export type QuickAddState = { status: "idle" | "success" | "error"; message?: string };

const quickAddSchema = z.object({
  full_name: z.string().trim().min(1, "Enter a name.").max(200),
  company: optionalText(200),
  role: optionalText(200),
  how_met: optionalText(500),
  cadence_days: z.enum(["", "14", "30", "60", "90", "180"]).transform((v) => (v ? Number(v) : null)),
  ask_kind: z.enum(["", ...ASK_KINDS]),
  ask_detail: optionalText(250),
});

export async function quickAddContact(_prev: QuickAddState, formData: FormData): Promise<QuickAddState> {
  const parsed = quickAddSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { ask_kind, ask_detail, ...contact } = parsed.data;

  const supabase = await createClient();
  const { data: created, error } = await supabase.from("contacts").insert(contact).select("id").single();
  if (error || !created) return { status: "error", message: "Couldn't save that contact. Try again." };

  if (ask_kind) {
    const { today } = await userNow();
    const label = ASK_KIND_LABEL[ask_kind];
    const title = ask_detail ?? (contact.company ? `${label} at ${contact.company}` : `${label} from ${contact.full_name}`);
    const { error: askError } = await supabase
      .from("asks")
      .insert({ contact_id: created.id, kind: ask_kind, title, next_action_on: today });
    if (askError) return { status: "error", message: "Saved the contact, but not the ask. Add it again." };
  }

  refresh();
  return { status: "success", message: `Added ${contact.full_name}.` };
}

// ─── Asks ─────────────────────────────────────────────────────────────────────

const askOpSchema = z.object({
  id: z.uuid(),
  op: z.enum(["sent", "followed_up", "snooze", "won", "declined"]),
});

export async function updateAsk(formData: FormData): Promise<void> {
  const parsed = askOpSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return;
  const { id, op } = parsed.data;

  const supabase = await createClient();
  const { data: ask } = await supabase
    .from("asks")
    .select("contact_id, title, status, follow_ups")
    .eq("id", id)
    .is("closed_at", null)
    .maybeSingle();
  if (!ask) return;

  const { today } = await userNow();
  const next = applyAskOp(ask, op as AskOp, today, ask.title);

  if (next.log) {
    await supabase.from("interactions").insert({ contact_id: ask.contact_id, ...next.log });
  }
  await supabase
    .from("asks")
    .update({
      status: next.status,
      follow_ups: next.follow_ups,
      next_action_on: next.next_action_on,
      closed_at: next.closed ? new Date().toISOString() : null,
    })
    .eq("id", id);

  refresh();
}

// ─── Reconnect ────────────────────────────────────────────────────────────────

const touchSchema = z.object({ id: z.uuid(), op: z.enum(["touched", "snooze"]) });

export async function touchContact(formData: FormData): Promise<void> {
  const parsed = touchSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return;
  const supabase = await createClient();

  if (parsed.data.op === "touched") {
    // The interactions trigger moves last_touch_at and reschedules next_touch_on.
    await supabase.from("interactions").insert({ contact_id: parsed.data.id, kind: "message", summary: "Checked in" });
  } else {
    const { today } = await userNow();
    await supabase.from("contacts").update({ next_touch_on: addDays(today, 7) }).eq("id", parsed.data.id);
  }
  refresh();
}

// ─── Daily outreach ───────────────────────────────────────────────────────────

const bumpSchema = z.object({
  field: z.enum(["requests", "messages", "accepts"]),
  delta: z.enum(["1", "-1"]).transform(Number),
});

export async function bumpOutreach(formData: FormData): Promise<void> {
  const parsed = bumpSchema.safeParse({ field: formData.get("field"), delta: formData.get("delta") });
  if (!parsed.success) return;
  const { today } = await userNow();
  const supabase = await createClient();
  await supabase.rpc("bump_daily_log", { p_day: today, p_field: parsed.data.field, p_delta: parsed.data.delta });
  refresh();
}

const goalSchema = z.object({ daily_goal: z.coerce.number().int().min(1).max(100) });

export async function setDailyGoal(formData: FormData): Promise<void> {
  const parsed = goalSchema.safeParse({ daily_goal: formData.get("daily_goal") });
  if (!parsed.success) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return;
  await supabase.from("profiles").update(parsed.data).eq("id", auth.claims.sub);
  refresh();
}
