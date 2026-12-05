"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { fitDeadline } from "@/lib/asks";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

/** "New jobs" → Dismiss: take it off Today (with Undo). */
export async function dismissJobChange(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failed();
  const supabase = await createClient();
  const { error } = await supabase.from("job_changes").update({ status: "dismissed" }).eq("id", id.data).eq("status", "new");
  if (error) return failed();
  refresh();
  return done("Dismissed.", { kind: "job_change_restore", id: id.data });
}

// ─── Start from a job ────────────────────────────────────────────────────────

const referralSchema = z.object({
  contact_id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  job_url: z
    .union([z.url({ protocol: /^https?$/ }).max(2000), z.literal("")])
    .optional()
    .transform((v) => v || null),
  deadline: z
    .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")])
    .optional()
    .transform((v) => v || null),
});

/** One press: a referral ask to this contact for this job, due now (or early enough for the deadline). */
export async function askForReferral(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = referralSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failed("Add the job title and company first.");
  const { contact_id, title, company, job_url, deadline } = parsed.data;
  const supabase = await createClient();
  const { data: contact } = await supabase.from("contacts").select("full_name").eq("id", contact_id).maybeSingle();
  if (!contact) return failed("That contact no longer exists.");
  const { today } = await userNow();
  const next_action_on = fitDeadline(today, deadline, "planned", today);
  const { data: ask, error } = await supabase
    .from("asks")
    .insert({ contact_id, kind: "referral", title: `Referral for ${title} at ${company}`.slice(0, 300), deadline, job_url, next_action_on })
    .select("id")
    .single();
  if (error || !ask) return failed();
  refresh();
  return done(`Added. Your ask to ${contact.full_name} is in Due today.`, { kind: "remove_ask", id: ask.id });
}
