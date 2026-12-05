import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Supabase client for Client Components (runs in the browser). */
export function createClient() {
  return createBrowserClient(env.supabaseUrl, env.supabaseKey);
}
