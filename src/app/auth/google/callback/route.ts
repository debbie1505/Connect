import { timingSafeEqual } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { exchangeCode, GMAIL_SCOPE, gmailClient, googleConfigured, revoke, STATE_COOKIE } from "@/lib/gmail/google";
import { MAX_GMAIL_ACCOUNTS, syncGmail } from "@/lib/gmail/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Google sends the user back here. Saves the account (a new one, or a fresh token for one already
 * connected), then reads its last 30 days in the background.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/settings?gmail=${result}#gmail`, origin));
    res.cookies.delete({ name: STATE_COOKIE, path: "/auth/google" });
    return res;
  };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return NextResponse.redirect(new URL("/login?next=/settings", origin));
  if (!googleConfigured()) return back("off");

  const state = searchParams.get("state") ?? "";
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  if (!expected || state.length !== expected.length || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) return back("error");
  if (searchParams.get("error")) return back("denied");
  const code = searchParams.get("code");
  if (!code) return back("error");

  const tokens = await exchangeCode(code, `${origin}/auth/google/callback`);
  if (!tokens?.refreshToken) return back("error");
  // The user can untick Gmail on Google's screen: without it there's nothing to read.
  if (!tokens.scope.split(" ").includes(GMAIL_SCOPE)) {
    await revoke(tokens.refreshToken);
    return back("scope");
  }

  const admin = createAdminClient()!;
  let email: string;
  try {
    email = (await gmailClient(tokens.accessToken).profile()).emailAddress.toLowerCase();
  } catch {
    return back("error");
  }
  const { data: existing } = await admin.from("google_accounts").select("id, email").eq("user_id", userId);
  const again = existing?.find((a) => a.email === email);
  if (!again && (existing?.length ?? 0) >= MAX_GMAIL_ACCOUNTS) {
    await revoke(tokens.refreshToken);
    return back("limit");
  }
  // Reconnecting an account keeps its place in the list and its cursor is reset to read afresh.
  const { data: saved, error } = await admin
    .from("google_accounts")
    .upsert(
      { user_id: userId, email, refresh_token: tokens.refreshToken, history_id: null, synced_at: null, last_error: null, sync_started_at: null, ...(again ? {} : { connected_at: new Date().toISOString() }) },
      { onConflict: "user_id,email" },
    )
    .select("id")
    .single();
  if (error || !saved) {
    console.error("[gmail] couldn't save account", error?.message);
    return back("error");
  }
  after(() => syncGmail(userId, saved.id));
  return back(again ? "reconnected" : "connected");
}
