"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { revoke } from "./google";
import { syncGmail } from "./sync";

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

export async function syncGmailNow(): Promise<ActionResult> {
  const userId = await me();
  if (!userId) return failed();
  const r = await syncGmail(userId);
  refresh();
  if (!r.ok) return failed(r.message);
  if (r.busy) return done("Already checking Gmail. Refresh in a minute to see what it found.");
  if (!r.logged) return done("Up to date. Nothing new with your contacts.");
  return done(`Logged ${r.logged} ${r.logged === 1 ? "email" : "emails"} with your contacts${r.replies ? `, including ${r.replies} ${r.replies === 1 ? "reply" : "replies"} on open asks` : ""}.`);
}

/** Revokes Conexus's access to one Gmail account at Google and forgets it. What was already logged stays. */
export async function disconnectGmail(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  const userId = await me();
  const admin = createAdminClient();
  if (!id.success || !userId || !admin) return failed();
  // The admin client skips RLS: the user_id filter is what keeps this to the caller's own accounts.
  const { data } = await admin.from("google_accounts").select("email, refresh_token").eq("id", id.data).eq("user_id", userId).maybeSingle();
  if (!data) return failed("That account was already disconnected.");
  await revoke(data.refresh_token);
  const { error } = await admin.from("google_accounts").delete().eq("id", id.data).eq("user_id", userId);
  if (error) return failed();
  refresh();
  return done(`Disconnected ${data.email}. Emails already on your timelines stay.`);
}
