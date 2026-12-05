import * as oauth from "openid-client";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { saveVillageLink, VILLAGE_REDIRECT_URI, villageEnabled, villageOAuth } from "@/lib/village";

// Village sends the user back here with a code. We exchange it, and openid-client verifies the
// ID token (signature, issuer, audience, nonce/state, PKCE). Its `sub` is the user's Village id:
// the only thing we keep. We never keep Village's access or refresh tokens.
export async function GET(request: NextRequest) {
  const done = (result: "linked" | "cancelled" | "error") => {
    const back = request.cookies.get("village_return")?.value === "welcome" ? "/welcome?step=profile&village=" : "/settings?village=";
    const response = NextResponse.redirect(new URL(`${back}${result}`, request.url));
    response.cookies.set("village_oauth", "", { path: "/auth/village", maxAge: 0 });
    response.cookies.set("village_return", "", { path: "/auth/village", maxAge: 0 });
    return response;
  };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return NextResponse.redirect(new URL("/login?next=/settings", request.url));
  if (!villageEnabled) return done("error");

  // Behind a proxy request.url isn't the public address: rebuild it from the registered redirect URI.
  const callbackUrl = new URL(VILLAGE_REDIRECT_URI + request.nextUrl.search);
  if (callbackUrl.searchParams.has("error")) return done("cancelled");
  const saved = /^([\w-]+)\.([\w-]+)$/.exec(request.cookies.get("village_oauth")?.value ?? "");
  if (!saved) return NextResponse.redirect(new URL("/auth/village", request.url)); // over 10 minutes: start again

  try {
    const tokens = await oauth.authorizationCodeGrant(await villageOAuth(), callbackUrl, {
      pkceCodeVerifier: saved[1],
      expectedState: saved[2],
    });
    const sub = tokens.claims()?.sub;
    if (!sub) throw new Error("No ID token in Village's answer");
    await saveVillageLink(userId, sub);
    return done("linked");
  } catch (error) {
    console.error("Village sign-in failed", error);
    return done("error");
  }
}
