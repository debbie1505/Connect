import { cronAuthorized } from "@/lib/cron-auth";
import { runDigest } from "@/lib/digest-send";

// The hourly digest run, called by Vercel Schedules (vercel.json "daily-digest") with
// `Authorization: Bearer $CRON_SECRET`. Anyone else gets a 401. Even a call that got through
// couldn't spam anyone: a digest only goes out at the user's chosen hour, once a day.
export async function POST(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const run = await runDigest();
  console.log(`[digest] ${run.sent} sent, ${run.quiet} quiet, ${run.failed} failed of ${run.checked}`);
  return Response.json(run);
}
