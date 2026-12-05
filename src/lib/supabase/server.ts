import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Create a new one per request: it reads the user's session from that request's cookies.
 */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase checks token expiry with Date.now(). With Cache Components on, Next.js won't let a clock
  // read leak into a prerendered page; io() marks everything after it as per-request work.
  await io();

  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Components can't set cookies. That's fine: src/proxy.ts refreshes the session.
        }
      },
    },
  });
}
