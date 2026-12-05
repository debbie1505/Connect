import Link from "next/link";
import type { ReactNode } from "react";
import { AskActions, primaryBtn, smallBtn } from "@/components/ask-actions";
import { SubmitButton } from "@/components/submit-button";
import { ASK_KIND_LABEL, laneSplit, nextStepLabel, type AskKind, type AskStatus, type LaneSplit } from "@/lib/asks";
import { addDays, describeAgo, describeDue, formatDay, greeting, streak } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { bumpOutreach, setDailyGoal, touchContact } from "./actions";

// ─── Shared bits ──────────────────────────────────────────────────────────────

/** A heat-sheet section: condensed title over a two-pixel ink rule, no box around it. */
export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={slug(title)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-ink pb-2">
        <h2 id={slug(title)} className="sheet-title">
          {title}
        </h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function SkeletonRows({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xs bg-line-soft" />
      ))}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xs border border-dashed border-line px-4 py-5 text-sm text-muted">{children}</p>;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");

type ContactRef = { id: string; full_name: string; company: string | null } | null;

// ─── Greeting ─────────────────────────────────────────────────────────────────

export async function Greeting() {
  const [supabase, now] = await Promise.all([createClient(), userNow()]);
  const { data: profile } = await supabase.from("profiles").select("full_name").maybeSingle();
  const first = profile?.full_name?.trim().split(/\s+/)[0];
  return (
    <>
      <h1 className="display text-[2.75rem] leading-none text-balance">
        {greeting(now.hour)}
        {first ? `, ${first}` : ""}
      </h1>
      <p className="mt-2 text-muted">{formatDay(now.today)}</p>
    </>
  );
}

// ─── Getting started (new users only) ─────────────────────────────────────────

export async function GettingStarted() {
  const supabase = await createClient();
  const { count } = await supabase.from("contacts").select("id", { count: "exact", head: true });
  if (count) return null;
  return (
    <div className="panel p-6">
      <h2 className="sheet-title">Get started</h2>
      <p className="mt-2 text-sm text-muted">Today fills up as you add people. Three ways to fill Today:</p>
      <ol className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          <>Add someone you talked to recently with <strong>Quick add</strong>, and set how often to keep in touch.</>,
          <>Add an <strong>ask</strong> (a referral, an intro, some advice) and Connect schedules your follow-ups.</>,
          <>Log your outreach each day to build a streak.</>,
        ].map((step, i) => (
          <li key={i} className="flex gap-3 border-t border-line pt-3 text-sm">
            <span className="clock-md text-track">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-sm">
        Have a big network already?{" "}
        <Link href="/contacts/import" className="link">
          Import your LinkedIn connections
        </Link>
      </p>
    </div>
  );
}

// ─── Asks due: the heat sheet ─────────────────────────────────────────────────

export type AskRow = {
  id: string;
  title: string;
  kind: AskKind;
  status: AskStatus;
  follow_ups: number;
  next_action_on: string;
  contact: ContactRef;
};

const LANE_COLS = "sm:grid-cols-[3rem_minmax(0,1fr)_9rem_6.5rem] xl:grid-cols-[3rem_minmax(0,1fr)_15rem_6.5rem]";

export async function DueAsks() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("asks")
    .select("id, title, kind, status, follow_ups, next_action_on, contact:contacts(id, full_name, company)")
    .is("closed_at", null)
    .lte("next_action_on", addDays(today, 7))
    .order("next_action_on")
    .limit(30)
    .returns<AskRow[]>();

  const due = (data ?? []).filter((a) => a.next_action_on <= today);
  return <HeatSheet due={due} upcoming={(data ?? []).length - due.length} today={today} />;
}

export function HeatSheet({ due, upcoming, today }: { due: AskRow[]; upcoming: number; today: string }) {
  if (!due.length) {
    return (
      <Empty>
        Nothing due{upcoming ? `. ${upcoming} coming up this week` : ""}. Add an ask with Quick add and its follow-ups
        will appear here on the right day.
      </Empty>
    );
  }

  const lanes = due.map((ask) => ({ ask, split: laneSplit(ask, today) }));
  // One scale for every lane, so a day is the same length on each split. At least a week wide.
  const scale = Math.max(7, ...lanes.map(({ split }) => Math.max(split.waited, split.mark)));

  return (
    <>
      <div className={`hidden ${LANE_COLS} gap-x-5 border-b border-ink px-3 pb-2 sm:grid`} aria-hidden>
        <span className="clock-sm text-muted">No.</span>
        <span className="clock-sm text-muted">Ask</span>
        <span className="clock-sm text-muted">Days waiting</span>
        <span className="clock-sm text-right text-muted">Status</span>
      </div>
      <ol aria-label="Asks due today">
        {lanes.map(({ ask, split }, i) => {
          const overdue = ask.next_action_on < today;
          return (
            <li
              key={ask.id}
              className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 border-b border-line px-2 py-4 ${LANE_COLS} sm:items-center sm:gap-x-5 sm:px-3 ${
                overdue ? "bg-track-tint" : ""
              }`}
            >
              <span className="clock-lg text-center text-track" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[17px] font-semibold leading-snug">
                  {ask.contact ? (
                    <Link href={`/contacts/${ask.contact.id}`} className="hover:underline">
                      {ask.contact.full_name}
                    </Link>
                  ) : (
                    "Unknown contact"
                  )}
                  {ask.contact?.company && <span className="font-normal text-muted"> · {ask.contact.company}</span>}
                </p>
                <p className="text-sm">
                  <span className="tag mr-1.5">{ASK_KIND_LABEL[ask.kind]}</span>
                  {ask.title}
                </p>
                <p className="mt-1 text-sm text-muted">Next: {nextStepLabel(ask)}</p>
                <AskActions id={ask.id} status={ask.status} />
              </div>
              <LaneClock split={split} due={describeDue(ask.next_action_on, today)} overdue={overdue} />
              <div className="col-span-2 col-start-2 sm:col-span-1 sm:col-start-3 sm:row-start-1">
                <Split split={split} scale={scale} />
              </div>
            </li>
          );
        })}
      </ol>
      {upcoming > 0 && (
        <p className="mt-4 text-sm text-muted">
          {upcoming} more {upcoming === 1 ? "ask" : "asks"} coming up this week.
        </p>
      )}
    </>
  );
}

/** The signature move: a bar exactly as long as the days waited, against the follow-up mark. */
function Split({ split, scale }: { split: LaneSplit; scale: number }) {
  const pct = (days: number) => `${(Math.min(days, scale) / scale) * 100}%`;
  const label =
    split.mark === 0
      ? "Not sent yet"
      : `Waited ${split.waited} ${split.waited === 1 ? "day" : "days"} of ${split.mark}${split.over ? `, ${split.over} over` : ""}`;
  return (
    <div className="pt-4" role="img" aria-label={label}>
      <div className="relative h-5">
        {/* day ticks: one-pixel lane lines */}
        <div
          className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-line-soft"
          style={{
            backgroundImage: `repeating-linear-gradient(90deg, var(--color-line) 0 1px, transparent 1px calc(100% / ${scale}))`,
          }}
        />
        <div
          className={`absolute left-0 top-1/2 h-2 -translate-y-1/2 transition-[width] duration-500 ease-out ${split.over ? "bg-track" : "bg-ink"}`}
          style={{ width: pct(split.waited) }}
        />
        <div className="absolute top-0 h-5 w-px bg-track" style={{ left: pct(split.mark) }}>
          <span className={`clock-sm absolute -top-4 ${split.mark === 0 ? "" : "-translate-x-1/2"} normal-case tracking-normal text-track-deep`}>
            {split.mark === 0 ? "SEND" : `${split.mark}d`}
          </span>
        </div>
      </div>
    </div>
  );
}

function LaneClock({ split, due, overdue }: { split: LaneSplit; due: string; overdue: boolean }) {
  return (
    <p className={`text-right ${overdue ? "text-track" : ""}`}>
      <span className="clock-md block">{split.waited}d</span>
      <span className={`mt-1 block text-xs font-semibold ${overdue ? "text-track-deep" : "text-muted"}`}>{due}</span>
    </p>
  );
}

// ─── Reconnect ────────────────────────────────────────────────────────────────

export type ReconnectRow = {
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
  return <ReconnectList rows={data ?? []} today={today} timeZone={timeZone} />;
}

export function ReconnectList({ rows: data, today, timeZone }: { rows: ReconnectRow[]; today: string; timeZone: string }) {
  if (!data.length) {
    return (
      <Empty>
        No one to reconnect with today. Give a contact a keep-in-touch cadence and they&apos;ll show up here when it&apos;s
        time.
      </Empty>
    );
  }

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul>
      {data.map((c) => (
        <li key={c.id} className="flex flex-col gap-2.5 border-b border-line py-3.5">
          <div className="min-w-0">
            <Link href={`/contacts/${c.id}`} className="font-semibold hover:underline">
              {c.full_name}
            </Link>
            <p className="text-sm text-muted">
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

// ─── Daily outreach: the lap counter ──────────────────────────────────────────

const COUNTERS = [
  { field: "requests", label: "Connection requests" },
  { field: "messages", label: "Messages sent" },
  { field: "accepts", label: "Requests accepted" },
] as const;

export type LogRow = { day: string; requests: number; messages: number; accepts: number };

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "narrow", timeZone: "UTC" });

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

  return <OutreachLog goal={profile?.daily_goal ?? 5} logs={logs ?? []} today={today} />;
}

export function OutreachLog({ goal, logs, today }: { goal: number; logs: LogRow[]; today: string }) {
  // Outreach = what you sent. Accepts are tracked but don't count toward the goal: you can't control them.
  const totals = new Map(logs.map((l) => [l.day, l.requests + l.messages]));
  const todayLog = logs.find((l) => l.day === today) ?? { requests: 0, messages: 0, accepts: 0 };
  const done = todayLog.requests + todayLog.messages;
  const days = streak(totals, goal, today);
  // One tick per lap when the goal is small enough to count; otherwise ten segments.
  const segments = goal <= 12 ? goal : 10;
  const filled = Math.min(segments, Math.floor((done / goal) * segments));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <p className="flex items-baseline gap-2" aria-label={`${done} of ${goal} sent today`}>
          <span className="clock-xl">{done}</span>
          <span className="clock-md text-muted">/ {goal}</span>
        </p>
        <p className="pb-1 text-right text-sm font-semibold">
          {days > 0 ? `${days}-day streak` : <span className="font-normal text-muted">Start a streak today</span>}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Today's outreach goal"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={goal}
        className="mt-4 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={`h-2.5 ${i < filled ? (done >= goal ? "bg-win" : "bg-track") : "bg-line-soft"}`} />
        ))}
      </div>
      {done >= goal && <p className="mt-2 text-sm font-semibold text-win">Goal met for today.</p>}

      <figure className="mt-5">
        <figcaption className="clock-sm text-muted">Last 7 days</figcaption>
        <ol className="mt-2 grid grid-cols-7 gap-1.5">
          {week.map((day) => {
            const total = totals.get(day) ?? 0;
            const h = Math.max(4, Math.min(1, total / goal) * 44);
            return (
              <li key={day} className="flex flex-col items-center gap-1" aria-label={`${formatDay(day)}: ${total} sent`}>
                <span className="flex h-11 w-full items-end">
                  <span
                    className={`w-full ${day === today ? "bg-track" : total >= goal ? "bg-ink" : "bg-bar-quiet"}`}
                    style={{ height: `${h}px` }}
                  />
                </span>
                <span className="text-xs text-muted" aria-hidden>
                  {WEEKDAY.format(new Date(`${day}T00:00:00Z`))}
                </span>
              </li>
            );
          })}
        </ol>
      </figure>

      <ul className="mt-5 border-t border-line">
        {COUNTERS.map(({ field, label }) => (
          <li key={field} className="flex items-center justify-between gap-2 border-b border-line py-2">
            <span className="text-sm">{label}</span>
            <form action={bumpOutreach} className="flex items-center gap-1.5">
              <input type="hidden" name="field" value={field} />
              <SubmitButton
                name="delta"
                value="-1"
                aria-label={`One fewer: ${label}`}
                className="btn size-8 p-0"
                disabled={todayLog[field] === 0}
              >
                <Glyph d="M3 8h10" />
              </SubmitButton>
              <span className="clock-md w-8 text-center text-xl" aria-label={`${label} today`}>
                {todayLog[field]}
              </span>
              <SubmitButton name="delta" value="1" aria-label={`One more: ${label}`} className="btn size-8 p-0">
                <Glyph d="M3 8h10M8 3v10" />
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      <form action={setDailyGoal} className="mt-4 flex items-center gap-2 text-sm">
        <label htmlFor="daily_goal" className="label">
          Daily goal
        </label>
        <input id="daily_goal" name="daily_goal" type="number" min={1} max={100} defaultValue={goal} className="field w-20 py-1" />
        <SubmitButton pendingLabel="Saving…" className={smallBtn}>
          Save
        </SubmitButton>
      </form>
    </>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      <path d={d} />
    </svg>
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

export type RecentRow = { id: string; kind: string; summary: string | null; occurred_at: string; contact: ContactRef };

export async function Recent() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("interactions")
    .select("id, kind, summary, occurred_at, contact:contacts(id, full_name, company)")
    .order("occurred_at", { ascending: false })
    .limit(6)
    .returns<RecentRow[]>();
  return <RecentList rows={data ?? []} today={today} timeZone={timeZone} />;
}

export function RecentList({ rows: data, today, timeZone }: { rows: RecentRow[]; today: string; timeZone: string }) {
  if (!data.length) return <Empty>Your activity will show up here as you log outreach and follow-ups.</Empty>;

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul className="text-sm">
      {data.map((i) => (
        <li key={i.id} className="flex justify-between gap-3 border-b border-line py-2.5">
          <span className="min-w-0">
            {i.contact && (
              <Link href={`/contacts/${i.contact.id}`} className="font-semibold hover:underline">
                {i.contact.full_name}
              </Link>
            )}
            <span className="text-muted"> · {i.summary || KIND_LABEL[i.kind]}</span>
          </span>
          <span className="shrink-0 tabular text-muted">{describeAgo(dayOf(i.occurred_at), today)}</span>
        </li>
      ))}
    </ul>
  );
}
