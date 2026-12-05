import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { hourIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { buildDigest, digestDay, type DigestAsk, type DigestProfile, type DigestReconnect } from "./digest";

// The hourly digest run: find people whose morning it is, and email each one what's due.
// Needs SUPABASE_SECRET_KEY (to read everyone's due items with no one signed in), RESEND_API_KEY
// and DIGEST_FROM. Without them the job does nothing and Settings hides the digest options.

export function digestConfigured(): boolean {
  return !!(process.env.SUPABASE_SECRET_KEY && process.env.RESEND_API_KEY && process.env.DIGEST_FROM);
}

type ProfileRow = DigestProfile & { id: string; full_name: string | null; daily_goal: number };
export type DigestRun = { checked: number; sent: number; quiet: number; failed: number };

const PAGE = 1000;
// Fetch more than we show so "and N more" is right, without loading someone's whole backlog.
const FETCH = 50;

export async function runDigest(now = new Date()): Promise<DigestRun> {
  const run: DigestRun = { checked: 0, sent: 0, quiet: 0, failed: 0 };
  const admin = createAdminClient();
  if (!admin || !digestConfigured()) return run;
  const resend = new Resend(process.env.RESEND_API_KEY);

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name, daily_goal, time_zone, digest_enabled, digest_hour, digest_sent_on")
      .eq("digest_enabled", true)
      .not("time_zone", "is", null)
      .order("id")
      .range(from, from + PAGE - 1)
      .returns<ProfileRow[]>();
    if (error) throw new Error(`digest: couldn't load profiles: ${error.message}`);

    for (const profile of data ?? []) {
      const today = digestDay(profile, now);
      if (!today) continue;
      run.checked++;
      const outcome = await sendOne(admin, resend, profile, today).catch((e: unknown) => {
        console.error("[digest] failed for one user", e instanceof Error ? e.message : e);
        return "failed" as const;
      });
      run[outcome]++;
    }
    if ((data ?? []).length < PAGE) break;
  }
  return run;
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function sendOne(admin: Admin, resend: Resend, profile: ProfileRow, today: string): Promise<"sent" | "quiet" | "failed"> {
  // Claim today first. If another run already did, the update matches no row and we stop: two runs
  // that overlap can't both send.
  const { data: claimed } = await admin
    .from("profiles")
    .update({ digest_sent_on: today })
    .eq("id", profile.id)
    .or(`digest_sent_on.is.null,digest_sent_on.neq.${today}`)
    .select("id");
  if (!claimed?.length) return "quiet";
  const release = () => admin.from("profiles").update({ digest_sent_on: profile.digest_sent_on }).eq("id", profile.id).eq("digest_sent_on", today);

  // RLS is bypassed: every query filters by user_id.
  const [asks, reconnect] = await Promise.all([
    admin
      .from("asks")
      .select("id, title, kind, status, follow_ups, next_action_on, deadline, contact:contacts(id, full_name, company)")
      .eq("user_id", profile.id)
      .is("closed_at", null)
      .lte("next_action_on", today)
      .order("next_action_on")
      .limit(FETCH)
      .returns<DigestAsk[]>(),
    admin
      .from("contacts")
      .select("id, full_name, company, next_touch_on")
      .eq("user_id", profile.id)
      .lte("next_touch_on", today)
      .order("next_touch_on")
      .limit(FETCH)
      .returns<DigestReconnect[]>(),
  ]);
  if (asks.error || reconnect.error) {
    await release();
    throw new Error(`couldn't load due items: ${(asks.error ?? reconnect.error)!.message}`);
  }

  const email = buildDigest({
    firstName: profile.full_name?.trim().split(/\s+/)[0] || null,
    today,
    hour: hourIn(profile.time_zone!, new Date()),
    asks: asks.data ?? [],
    reconnect: reconnect.data ?? [],
    dailyGoal: profile.daily_goal,
    siteUrl: env.siteUrl,
  });
  if (!email) return "quiet"; // nothing due: no email today

  const { data: user } = await admin.auth.admin.getUserById(profile.id);
  const to = user?.user?.email;
  if (!to) return "quiet";

  const { error } = await resend.emails.send(
    {
      from: process.env.DIGEST_FROM!,
      to,
      subject: email.subject,
      text: email.text,
      html: email.html,
    },
    // Resend drops a repeat of the same key within 24 hours: a second delivery can't double-send.
    { idempotencyKey: `digest/${profile.id}/${today}` },
  );
  if (error) {
    await release(); // let the next hourly run try again (within the 3-hour window)
    throw new Error(`Resend: ${error.name} ${error.message}`);
  }
  return "sent";
}

