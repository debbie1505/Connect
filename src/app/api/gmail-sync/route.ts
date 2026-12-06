import { cronAuthorized } from "@/lib/cron-auth";
import { googleConfigured } from "@/lib/gmail/google";
import { syncAll } from "@/lib/gmail/sync";

// Hourly (vercel.json "gmail-sync", half past, away from the digest): reads new Gmail envelopes
// for everyone who connected Gmail and hasn't been synced in the last 50 minutes.
export async function POST(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  if (!googleConfigured()) return Response.json({ synced: 0, failed: 0, off: true });
  const run = await syncAll();
  console.log(`[gmail] ${run.synced} synced, ${run.failed} failed`);
  return Response.json(run);
}
