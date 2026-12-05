import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Supabase with the project's secret key: it bypasses row-level security.
 * Only for jobs that run with no user signed in (the daily digest). Every query made with it must
 * filter by user_id itself, because RLS no longer does. Never import this into a page or action.
 * Returns null when SUPABASE_SECRET_KEY isn't set.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(env.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
