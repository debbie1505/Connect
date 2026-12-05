import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { villageSetupUrl } from "@/lib/village";

// GET /auth/village/setup: opens Village's page for adding a network source (Google, LinkedIn,
// or contacts by hand). Setup links work for 10 minutes, so we make one per click and never store it.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.redirect(new URL("/login?next=/settings", request.url));
  const url = await villageSetupUrl().catch(() => null);
  return NextResponse.redirect(url ?? new URL("/settings?village=error", request.url));
}
