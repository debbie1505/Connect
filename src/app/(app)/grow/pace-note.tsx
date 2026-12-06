import Link from "next/link";
import { addDays } from "@/lib/dates";
import { PACE_WARN_AT, WEEKLY_INVITE_LIMIT } from "@/lib/growth-stats";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

/** On To reach: a warning when this week's requests near LinkedIn's weekly limit. Nothing otherwise. */
export async function PaceNote() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase.from("daily_logs").select("requests").gt("day", addDays(today, -7));
  const sent = (data ?? []).reduce((s, l) => s + (l.requests as number), 0);
  if (sent < PACE_WARN_AT) return null;
  return (
    <p role="status" className="rounded-lg border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn-ink">
      {sent} requests in the last 7 days. LinkedIn allows about {WEEKLY_INVITE_LIMIT} a week, so slow down for a few days.{" "}
      <Link href="/grow/progress" className="underline">
        See your progress
      </Link>
    </p>
  );
}
