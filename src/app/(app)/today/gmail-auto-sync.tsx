import { after } from "next/server";
import { googleConfigured } from "@/lib/gmail/google";
import { syncGmail } from "@/lib/gmail/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const STALE_MS = 15 * 60_000;

/**
 * Renders nothing. Opening Today checks Gmail in the background (after the page is sent) when the
 * last check is over 15 minutes old, so new emails show up without waiting for the hourly run.
 */
export async function GmailAutoSync() {
  if (!googleConfigured()) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  const admin = createAdminClient();
  if (!userId || !admin) return null;
  const { data } = await admin.from("google_accounts").select("id, synced_at").eq("user_id", userId);
  const stale = (data ?? []).filter((a) => !a.synced_at || Date.now() - Date.parse(a.synced_at) > STALE_MS);
  if (stale.length) after(async () => { for (const a of stale) await syncGmail(userId, a.id); });
  return null;
}
