import * as oauth from "openid-client";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { VILLAGE_REDIRECT_URI, VILLAGE_SCOPE, villageEnabled, villageOAuth } from "@/lib/village";

// GET /auth/village: sends the signed-in user to Village to sign in and click Allow.
// PKCE verifier and state ride in a short-lived, HttpOnly cookie scoped to /auth/village.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(new URL("/login?next=/settings", request.url));
  if (!villageEnabled) return NextResponse.redirect(new URL("/settings", request.url));

  const codeVerifier = oauth.randomPKCECodeVerifier();
  const state = oauth.randomState();
  let url: URL;
  try {
    url = oauth.buildAuthorizationUrl(await villageOAuth(), {
      redirect_uri: VILLAGE_REDIRECT_URI,
      scope: VILLAGE_SCOPE,
      prompt: "consent", // without it Village drops offline_access, and server calls stop working
      code_challenge: await oauth.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: "S256",
      state,
    });
  } catch (error) {
    console.error("Village sign-in: discovery failed", error);
    return NextResponse.redirect(new URL("/settings?village=error", request.url));
  }

  const response = NextResponse.redirect(url);
  // ?return=welcome: started from first-run setup, so come back there. Only this one value: never
  // an arbitrary URL (that would be an open redirect).
  if (request.nextUrl.searchParams.get("return") === "welcome") {
    response.cookies.set("village_return", "welcome", { path: "/auth/village", httpOnly: true, sameSite: "lax", maxAge: 600 });
  }
  response.cookies.set("village_oauth", `${codeVerifier}.${state}`, {
    path: "/auth/village",
    httpOnly: true,
    sameSite: "lax",
    secure: VILLAGE_REDIRECT_URI.startsWith("https:"),
    maxAge: 600,
  });
  return response;
}
