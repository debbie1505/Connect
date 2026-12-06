import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authUrl, googleConfigured, STATE_COOKIE } from "@/lib/gmail/google";
import { createClient } from "@/lib/supabase/server";

/**
 * Settings → "Connect Gmail" (or "Connect another"): off to Google, where the user picks any of their
 * Google accounts, with a one-time state to check on return.
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(new URL("/login?next=/settings", origin));
  if (!googleConfigured()) return NextResponse.redirect(new URL("/settings?gmail=off#gmail", origin));

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(state, `${origin}/auth/google/callback`));
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: origin.startsWith("https:"), sameSite: "lax", maxAge: 600, path: "/auth/google" });
  return res;
}
