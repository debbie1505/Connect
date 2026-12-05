import type { ReactNode } from "react";
import { ASK_KIND_LABEL, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { addDays, describeAgo, describeDue, formatDay, greeting, streak } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { SubmitButton } from "@/components/submit-button";
import { bumpOutreach, setDailyGoal, touchContact, updateAsk } from "./actions";

// ─── Shared bits ──────────────────────────────────────────────────────────────

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={slug(title)} className="rounded-xl border border-black/10 p-5 dark:border-white/10">
      <h2 id={slug(title)} className="font-semibold">
        {title}
      </h2>
      {hint && <p className="mt-0.5 text-sm opacity-60">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SkeletonRows({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-md bg-black/5 dark:bg-white/10" />
      ))}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-black/[0.03] p-4 text-sm opacity-75 dark:bg-white/5">{children}</p>;
}

const smallBtn =
  "rounded-md border border-black/15 px-2.5 py-1 text-sm hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10";
const primaryBtn = "rounded-md bg-indigo-600 px-2.5 py-1 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");

type ContactRef = { full_name: string; company: string | null } | null;

// ─── Greeting ─────────────────────────────────────────────────────────────────

export async function Greeting() {
  const [supabase, now] = await Promise.all([createClient(), userNow()]);
  const { data: profile } = await supabase.from("profiles").select("full_name").maybeSingle();
  const first = profile?.full_name?.trim().split(/\s+/)[0];
  return (
    <>
      <p className="text-sm opacity-60">{formatDay(now.today)}</p>
      <h1 className="mt-1 text-2xl font-semibold">
        {greeting(now.hour)}
        {first ? `, ${first}` : ""}
      </h1>
    </>
  );
}

// ─── Getting started (new users only) ─────────────────────────────────────────

export async function GettingStarted() {
  const supabase = await createClient();
  const { count } = await supabase.from("contacts").select("id", { count: "exact", head: true });
  if (count) return null;
  return (
    <div className="rounded-xl bg-indigo-50 p-5 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-50">
      <h2 className="font-semibold">Welcome to Connect</h2>
      <p className="mt-1 text-sm opacity-80">Your Today page fills up as you add people. Three ways to start:</p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>Add someone you talked to recently with <strong>Quick add</strong>, and set how often to keep in touch.</li>
        <li>Add an <strong>ask</strong> (a referral, an intro, some advice) and we&apos;ll schedule your follow-ups.</li>
        <li>Log your outreach each day to build a streak.</li>
      </ol>
      <p className="mt-3 text-sm opacity-70">Importing your LinkedIn connections is coming next.</p>
    </div>
  );
}

// ─── Asks due ─────────────────────────────────────────────────────────────────

type AskRow = {
  id: string;
  title: string;
  kind: AskKind;
  status: AskStatus;
  follow_ups: number;
  next_action_on: string;
  contact: ContactRef;
};

export async function DueAsks() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("asks")
    .select("id, title, kind, status, follow_ups, next_action_on, contact:contacts(full_name, company)")
    .is("closed_at", null)
    .lte("next_action_on", addDays(today, 7))
    .order("next_action_on")
    .limit(30)
    .returns<AskRow[]>();

  const due = (data ?? []).filter((a) => a.next_action_on <= today);
  const upcoming = (data ?? []).length - due.length;

  if (!due.length) {
    return (
      <Empty>
        Nothing due{upcoming ? `. ${upcoming} coming up this week` : ""}. Add an ask with Quick add and its follow-ups
        will appear here on the right day.
      </Empty>
    );
  }

  return (
    <>
      <ul className="divide-y divide-black/10 dark:divide-white/10">
        {due.map((ask) => {
          const overdue = ask.next_action_on < today;
          const open = ask.status !== "planned";
          return (
            <li key={ask.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-medium">
                  {ask.contact?.full_name ?? "Unknown contact"}
                  {ask.contact?.company && <span className="font-normal opacity-60"> · {ask.contact.company}</span>}
                </p>
                <p className={`text-xs ${overdue ? "font-medium text-red-600 dark:text-red-400" : "opacity-60"}`}>
                  {describeDue(ask.next_action_on, today)}
                </p>
              </div>
              <p className="text-sm">
                <span className="mr-1.5 rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">
                  {ASK_KIND_LABEL[ask.kind]}
                </span>
                {ask.title}
              </p>
              <p className="mt-1 text-sm opacity-70">Next: {nextStepLabel(ask)}</p>
              <form action={updateAsk} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={ask.id} />
                {open ? (
                  <>
                    <SubmitButton name="op" value="followed_up" pendingLabel="Saving…" className={primaryBtn}>
                      I followed up
                    </SubmitButton>
                    <SubmitButton name="op" value="won" pendingLabel="Saving…" className={smallBtn}>
                      They said yes
                    </SubmitButton>
                    <SubmitButton name="op" value="declined" pendingLabel="Saving…" className={smallBtn}>
                      Close
                    </SubmitButton>
                  </>
                ) : (
                  <SubmitButton name="op" value="sent" pendingLabel="Saving…" className={primaryBtn}>
                    I sent it
                  </SubmitButton>
                )}
                <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={smallBtn}>
                  Snooze 3 days
                </SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>
      {upcoming > 0 && <p className="mt-4 text-sm opacity-60">{upcoming} more coming up this week.</p>}
    </>
  );
}

// ─── Reconnect ────────────────────────────────────────────────────────────────

type ReconnectRow = {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  last_touch_at: string | null;
  next_touch_on: string;
};

export async function Reconnect() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("contacts")
    .select("id, full_name, company, role, last_touch_at, next_touch_on")
    .lte("next_touch_on", today)
    .order("next_touch_on")
    .limit(8)
    .returns<ReconnectRow[]>();

  if (!data?.length) {
    return (
      <Empty>
        No one to reconnect with today. Give a contact a keep-in-touch cadence and they&apos;ll show up here when it&apos;s
        time.
      </Empty>
    );
  }

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul className="divide-y divide-black/10 dark:divide-white/10">
      {data.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div>
            <p className="font-medium">{c.full_name}</p>
            <p className="text-sm opacity-60">
              {[c.role, c.company].filter(Boolean).join(" at ") || "No role yet"} ·{" "}
              {c.last_touch_at ? `last in touch ${describeAgo(dayOf(c.last_touch_at), today)}` : "no contact logged yet"}
            </p>
          </div>
          <form action={touchContact} className="flex gap-2">
            <input type="hidden" name="id" value={c.id} />
            <SubmitButton name="op" value="touched" pendingLabel="Saving…" className={primaryBtn}>
              I reached out
            </SubmitButton>
            <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={smallBtn}>
              Next week
            </SubmitButton>
          </form>
        </li>
      ))}
    </ul>
  );
}

// ─── Daily outreach ───────────────────────────────────────────────────────────

const COUNTERS = [
  { field: "requests", label: "Connection requests" },
  { field: "messages", label: "Messages sent" },
  { field: "accepts", label: "Requests accepted" },
] as const;

type LogRow = { day: string; requests: number; messages: number; accepts: number };

export async function Outreach() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const [{ data: profile }, { data: logs }] = await Promise.all([
    supabase.from("profiles").select("daily_goal").maybeSingle(),
    supabase
      .from("daily_logs")
      .select("day, requests, messages, accepts")
      .gte("day", addDays(today, -90))
      .returns<LogRow[]>(),
  ]);

  const goal = profile?.daily_goal ?? 5;
  // Outreach = what you sent. Accepts are tracked but don't count toward the goal: you can't control them.
  const totals = new Map((logs ?? []).map((l) => [l.day, l.requests + l.messages]));
  const todayLog = logs?.find((l) => l.day === today) ?? { requests: 0, messages: 0, accepts: 0 };
  const done = todayLog.requests + todayLog.messages;
  const days = streak(totals, goal, today);
  const pct = Math.min(100, Math.round((done / goal) * 100));

  return (
    <>
      <div className="flex items-baseline justify-between">
        <p className="text-3xl font-semibold tabular-nums">
          {done}
          <span className="text-base font-normal opacity-60"> / {goal}</span>
        </p>
        <p className="text-sm opacity-70">{days > 0 ? `${days}-day streak` : "Start a streak today"}</p>
      </div>
      <div
        role="progressbar"
        aria-label="Today's outreach goal"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={goal}
        className="mt-2 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
      >
        <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
      {done >= goal && <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">Goal met. Nice work.</p>}

      <ul className="mt-4 space-y-2">
        {COUNTERS.map(({ field, label }) => (
          <li key={field} className="flex items-center justify-between gap-2">
            <span className="text-sm">{label}</span>
            <form action={bumpOutreach} className="flex items-center gap-2">
              <input type="hidden" name="field" value={field} />
              <SubmitButton name="delta" value="-1" aria-label={`One fewer: ${label}`} className={smallBtn} disabled={todayLog[field] === 0}>
                −
              </SubmitButton>
              <span className="w-6 text-center tabular-nums" aria-label={`${label} today`}>
                {todayLog[field]}
              </span>
              <SubmitButton name="delta" value="1" aria-label={`One more: ${label}`} className={smallBtn}>
                +
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      <form action={setDailyGoal} className="mt-4 flex items-center gap-2 border-t border-black/10 pt-3 text-sm dark:border-white/10">
        <label htmlFor="daily_goal" className="opacity-70">
          Daily goal
        </label>
        <input
          id="daily_goal"
          name="daily_goal"
          type="number"
          min={1}
          max={100}
          defaultValue={goal}
          className="w-16 rounded-md border border-black/15 bg-transparent px-2 py-1 dark:border-white/20"
        />
        <SubmitButton pendingLabel="Saving…" className={smallBtn}>
          Save
        </SubmitButton>
      </form>
    </>
  );
}

// ─── Recent activity ──────────────────────────────────────────────────────────

const KIND_LABEL: Record<string, string> = {
  connection_request: "Connection request",
  message: "Message",
  email: "Email",
  call: "Call",
  meeting: "Meeting",
  event: "Event",
  comment: "Comment",
  note: "Note",
};

type RecentRow = { id: string; kind: string; summary: string | null; occurred_at: string; contact: ContactRef };

export async function Recent() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("interactions")
    .select("id, kind, summary, occurred_at, contact:contacts(full_name, company)")
    .order("occurred_at", { ascending: false })
    .limit(6)
    .returns<RecentRow[]>();

  if (!data?.length) return <Empty>Your activity will show up here as you log outreach and follow-ups.</Empty>;

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul className="space-y-2 text-sm">
      {data.map((i) => (
        <li key={i.id} className="flex justify-between gap-3">
          <span>
            <span className="font-medium">{i.contact?.full_name}</span>
            <span className="opacity-70"> · {i.summary || KIND_LABEL[i.kind]}</span>
          </span>
          <span className="shrink-0 opacity-50">{describeAgo(dayOf(i.occurred_at), today)}</span>
        </li>
      ))}
    </ul>
  );
}
