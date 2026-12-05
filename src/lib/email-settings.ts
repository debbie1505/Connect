"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { isValidTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/** Saves the browser's time zone on the profile, so the morning digest goes out on the user's morning. */
export async function saveTimeZone(timeZone: string): Promise<void> {
  if (!isValidTimeZone(timeZone)) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return;
  await supabase.from("profiles").update({ time_zone: timeZone }).eq("id", auth.claims.sub);
}

const digestSchema = z.object({
  digest_enabled: z.literal("on").optional(),
  digest_hour: z.coerce.number().int().min(0).max(23),
});

/** Settings → Email: the morning digest on or off, and the hour it arrives. */
export async function saveDigestSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = digestSchema.safeParse({
    digest_enabled: formData.get("digest_enabled") ?? undefined,
    digest_hour: formData.get("digest_hour"),
  });
  if (!parsed.success) return failed();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return failed();
  const enabled = parsed.data.digest_enabled === "on";
  const { error } = await supabase
    .from("profiles")
    .update({ digest_enabled: enabled, digest_hour: parsed.data.digest_hour })
    .eq("id", auth.claims.sub);
  if (error) return failed();
  refresh();
  return done(enabled ? `Saved. The email arrives around ${hourLabel(parsed.data.digest_hour)} on days something is due.` : "Saved. No more morning emails.");
}

function hourLabel(h: number): string {
  if (h === 0) return "midnight";
  if (h === 12) return "noon";
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}
