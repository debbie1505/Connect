import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Paths anyone can see. Everything else requires a signed-in user.
const PUBLIC_PATHS = ["/", "/login", "/signup", "/forgot-password", "/goodbye"];
// Signed-in users who open these get sent to the app instead.
const SIGNED_OUT_ONLY = ["/login", "/signup", "/forgot-password"];
// /api/digest and /api/gmail-sync: hourly jobs (Vercel's scheduler). /api/inbound: Resend's webhook. None has a session.
const PUBLIC_PREFIXES = ["/auth/", "/api/digest", "/api/gmail-sync", "/api/inbound"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

/**
 * Runs before every page request:
 * 1. Refreshes the Supabase session cookie (access tokens expire after about an hour).
 * 2. Sends signed-out visitors on private pages to /login, remembering where they were headed.
 *
 * The real security boundary is row-level security in Postgres. This is the UX layer
 * that saves a round trip to a page that would render empty.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getClaims() verifies the JWT signature. Don't use getSession() here: it trusts the cookie as-is.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (signedIn && SIGNED_OUT_ONLY.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/today";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Skip static assets and image optimization.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
