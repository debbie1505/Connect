import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// "Download your data": everything Conexus stores for the signed-in user, as one JSON file.
// Row-level security limits every query to their own rows. Village sign-in tokens are left out
// (they're credentials, not your data); disconnect Village in Settings to revoke them. The same goes
// for the Gmail refresh token: only the connected address and sync times are included.
const TABLES = ["profiles", "contacts", "interactions", "asks", "targets", "daily_logs", "inbound_emails", "ai_usage"] as const;

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return new Response("Sign in first.", { status: 401 });

  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), email: auth.claims.email ?? null };
  for (const table of TABLES) {
    const { data, error } = await supabase.from(table).select("*").limit(100_000);
    if (error) return new Response(`Couldn't export ${table}. Try again.`, { status: 500 });
    out[table] = data;
  }
  const admin = createAdminClient();
  if (admin) {
    const { data } = await admin.from("google_accounts").select("email, synced_at, connected_at").eq("user_id", auth.claims.sub).order("connected_at");
    out.gmail_accounts = data ?? [];
  }
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="conexus-export-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
