import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonRows } from "@/components/ui";
import { addDays } from "@/lib/dates";
import { acceptance, PACE_WARN_AT, weekly, WEEKLY_INVITE_LIMIT } from "@/lib/growth-stats";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { FOLLOWUP_WINDOW_DAYS } from "../followups";
import { GrowHeader } from "../grow-header";

export const metadata: Metadata = { title: "Progress · Grow · Conexus" };

const WEEKS = 8;
const weekLabel = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

export default function ProgressPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="progress" />
      <Suspense fallback={<SkeletonRows rows={4} />}>
        <Progress />
      </Suspense>
    </div>
  );
}

async function Progress() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const since = addDays(today, -7 * WEEKS - 7);
  const [{ data: logs }, { data: targets }, { data: won }] = await Promise.all([
    supabase.from("daily_logs").select("day, requests").gte("day", since),
    supabase
      .from("targets")
      .select("status, requested_on, connected_on, thanked_on, chatted_on")
      .or(`requested_on.gte.${addDays(today, -60)},connected_on.gte.${since}`)
      .limit(5000),
    supabase.from("asks").select("closed_at").eq("status", "won").gte("closed_at", `${since}T00:00:00Z`),
  ]);

  const t = targets ?? [];
  const rows = weekly(today, WEEKS, [
    ...(logs ?? []).map((l) => ({ day: l.day as string, metric: "requests" as const, n: l.requests as number })),
    ...t.flatMap((x) => [
      ...(x.connected_on ? [{ day: x.connected_on, metric: "accepted" as const }] : []),
      ...(x.thanked_on ? [{ day: x.thanked_on, metric: "thanked" as const }] : []),
      ...(x.chatted_on ? [{ day: x.chatted_on, metric: "chats" as const }] : []),
    ]),
    ...(won ?? []).map((a) => ({ day: (a.closed_at as string).slice(0, 10), metric: "won" as const })),
  ]);

  const last7 = (logs ?? []).filter((l) => l.day > addDays(today, -7)).reduce((s, l) => s + (l.requests as number), 0);
  const rate = acceptance(
    today,
    t.filter((x) => x.requested_on).map((x) => ({ requested_on: x.requested_on!, accepted: x.status === "connected" })),
  );
  const recent = t.filter((x) => x.connected_on && x.connected_on >= addDays(today, -FOLLOWUP_WINDOW_DAYS));
  const thanked = recent.filter((x) => x.thanked_on).length;
  const chats = recent.filter((x) => x.chatted_on).length;
  const near = last7 >= PACE_WARN_AT;

  return (
    <div className="space-y-8">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile
          label="Requests, last 7 days"
          value={`${last7}`}
          note={
            near
              ? `Near LinkedIn's limit of about ${WEEKLY_INVITE_LIMIT} a week. Slow down.`
              : `LinkedIn allows about ${WEEKLY_INVITE_LIMIT} a week.`
          }
          warn={near}
        />
        <Tile
          label="Acceptance rate"
          value={rate ? `${Math.round(rate.rate * 100)}%` : "—"}
          note={rate ? `${rate.accepted} of ${rate.sent} requests sent 1 to 8 weeks ago.` : "Shows once 5 requests are at least a week old."}
        />
        <Tile label="New connections thanked" value={recent.length ? `${thanked} of ${recent.length}` : "—"} note="Accepted in the last 30 days." />
        <Tile label="First chats" value={`${chats}`} note="With people who accepted in the last 30 days." />
      </ul>

      <section aria-labelledby="by-week" className="card overflow-hidden">
        <h2 id="by-week" className="section-title border-b border-line px-6 py-4">
          Week by week
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium sm:px-6">
                  Week of
                </th>
                {["Requests sent", "Accepted", "Thanked", "First chats", "Asks won"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5 text-right font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, i) => (
                <tr key={r.week}>
                  <th scope="row" className="px-4 py-3 text-left font-normal sm:px-6">
                    {i === 0 ? "This week" : weekLabel.format(new Date(`${r.week}T00:00:00Z`))}
                  </th>
                  {[r.requests, r.accepted, r.thanked, r.chats, r.won].map((n, j) => (
                    <td key={j} className={`tabular px-4 py-3 text-right ${n ? "" : "text-muted"}`}>
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, note, warn = false }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <li className={`card p-4 sm:p-5 ${warn ? "ring-1 ring-inset ring-warn/40" : ""}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="tabular mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      <p className={`mt-2 text-sm ${warn ? "font-medium text-warn-ink" : "text-muted"}`}>{note}</p>
    </li>
  );
}
