import { ArrowRight, MessageSquarePlus, Minus, Plus, Upload, UserPlus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AskActions, primaryBtn, smallBtn } from "@/components/ask-actions";
import { SubmitButton } from "@/components/submit-button";
import { ASK_KIND_LABEL, waitStatus, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { addDays, describeAgo, describeDue, formatDay, greeting, streak } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { bumpOutreach, setDailyGoal, touchContact } from "./actions";

// ─── Shared bits ──────────────────────────────────────────────────────────────

export function Section({
  title,
  hint,
  children,
  flush = false,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  /** Lists run edge to edge; everything else gets padding. */
  flush?: boolean;
}) {
  return (
    <section aria-labelledby={slug(title)} className="card overflow-hidden">
      <header className="border-b border-line px-5 py-4">
        <h2 id={slug(title)} className="section-title">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </header>
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function SkeletonRows({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-3 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-subtle" />
      ))}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>;
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-ink">
      {initials || "?"}
    </span>
  );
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
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        {greeting(now.hour)}
        {first ? `, ${first}` : ""}
      </h1>
      <p className="mt-1 text-muted">{formatDay(now.today)}</p>
    </>
  );
}

// ─── Getting started (new users only) ─────────────────────────────────────────

const STEPS = [
  { icon: UserPlus, title: "Add a person", body: "Save someone you talked to recently with Quick add and set how often to keep in touch." },
  { icon: MessageSquarePlus, title: "Add an ask", body: "A referral, an intro or some advice. Connect schedules your follow-ups." },
  { icon: Upload, title: "Import LinkedIn", body: "Bring in your existing connections in one step.", href: "/contacts/import" },
];

export async function GettingStarted() {
  const supabase = await createClient();
  const { count } = await supabase.from("contacts").select("id", { count: "exact", head: true });
  if (count) return null;
  return (
    <section aria-labelledby="getting-started" className="card p-6">
      <h2 id="getting-started" className="text-base font-semibold">
        Welcome to Connect
      </h2>
      <p className="mt-1 text-sm text-muted">Today fills up as you add people. Start with any of these:</p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body, href }) => (
          <li key={title} className="rounded-lg border border-line p-4">
            <Icon aria-hidden className="size-5 text-accent" />
            <p className="mt-3 text-sm font-semibold">{title}</p>
            <p className="mt-1 text-sm text-muted">{body}</p>
            {href && (
              <Link href={href} className="link mt-2 inline-flex items-center gap-1 text-sm">
                Import connections <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── Asks due ─────────────────────────────────────────────────────────────────

export type AskRow = {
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
    .select("id, title, kind, status, follow_ups, next_action_on, contact:contacts(id, full_name, company)")
    .is("closed_at", null)
    .lte("next_action_on", addDays(today, 7))
    .order("next_action_on")
    .limit(30)
    .returns<AskRow[]>();

  const due = (data ?? []).filter((a) => a.next_action_on <= today);
  return <DueList due={due} upcoming={(data ?? []).length - due.length} today={today} />;
}

export function DueList({ due, upcoming, today }: { due: AskRow[]; upcoming: number; today: string }) {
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
      <ul className="divide-y divide-line">
        {due.map((ask) => {
          const overdue = ask.next_action_on < today;
          const split = waitStatus(ask, today);
          const name = ask.contact?.full_name ?? "Unknown contact";
          return (
            <li key={ask.id} className="flex gap-3.5 px-5 py-4">
              <Avatar name={name} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:justify-between sm:gap-4">
                  <p className="font-medium">
                    {ask.contact ? (
                      <Link href={`/contacts/${ask.contact.id}`} className="hover:underline">
                        {name}
                      </Link>
                    ) : (
                      name
                    )}
                    {ask.contact?.company && <span className="font-normal text-muted"> · {ask.contact.company}</span>}
                  </p>
                  <DueBadge overdue={overdue} planned={ask.status === "planned"} label={describeDue(ask.next_action_on, today)} />
                </div>
                <p className="mt-0.5 text-sm">
                  <span className="tag mr-1.5">{ASK_KIND_LABEL[ask.kind]}</span>
                  {ask.title}
                </p>
                <p className="mt-1.5 text-sm text-muted">
                  Next: {nextStepLabel(ask)}
                  {split.mark > 0 && <span className="block text-xs sm:inline sm:text-sm"><span className="hidden sm:inline"> · </span>{waitText(ask, split.waited, split.mark)}</span>}
                </p>
                <AskActions id={ask.id} status={ask.status} />
              </div>
            </li>
          );
        })}
      </ul>
      {upcoming > 0 && (
        <p className="border-t border-line bg-bg px-5 py-3 text-sm text-muted">
          {upcoming} more {upcoming === 1 ? "ask" : "asks"} coming up this week.
        </p>
      )}
    </>
  );
}

function DueBadge({ overdue, planned, label }: { overdue: boolean; planned: boolean; label: string }) {
  const tone = overdue
    ? "bg-danger-soft text-danger-ink ring-danger/20"
    : planned
      ? "bg-accent-soft text-accent-ink ring-accent/20"
      : "bg-warn-soft text-warn-ink ring-warn/30";
  return <span className={`badge ring-1 ring-inset ${tone}`}>{label}</span>;
}

/** Plain timing: how long ago the ask (or last follow-up) went out, and when a follow-up is due. */
function waitText(ask: AskRow, waited: number, mark: number) {
  const ago = waited === 0 ? "today" : waited === 1 ? "yesterday" : `${waited} days ago`;
  return `${ask.follow_ups === 0 ? "Asked" : "Followed up"} ${ago} · follow up after ${mark} days`;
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
    <ul className="divide-y divide-line">
      {data.map((c) => (
        <li key={c.id} className="flex gap-3 px-5 py-4">
          <Avatar name={c.full_name} />
          <div className="min-w-0 flex-1">
            <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
              {c.full_name}
            </Link>
            <p className="text-sm text-muted">{[c.role, c.company].filter(Boolean).join(" at ") || "No role yet"}</p>
            <p className="text-xs text-muted">
              {c.last_touch_at ? `Last in touch ${describeAgo(dayOf(c.last_touch_at), today)}` : "No contact logged yet"}
            </p>
            <form action={touchContact} className="mt-2.5 flex gap-2">
              <input type="hidden" name="id" value={c.id} />
              <SubmitButton name="op" value="touched" pendingLabel="Saving…" className={primaryBtn}>
                I reached out
              </SubmitButton>
              <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={smallBtn}>
                Next week
              </SubmitButton>
            </form>
          </div>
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
  const pct = Math.min(100, Math.round((done / goal) * 100));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <p>
          <span className="tabular text-3xl font-semibold tracking-tight">{done}</span>
          <span className="text-muted"> of {goal} sent today</span>
        </p>
        <p className="text-sm text-muted">{days > 0 ? `${days}-day streak` : "No streak yet"}</p>
      </div>
      <div
        role="progressbar"
        aria-label="Today's outreach goal"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={goal}
        className="mt-3 h-2 overflow-hidden rounded-full bg-subtle"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${done >= goal ? "bg-success" : "bg-accent"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {done >= goal && <p className="mt-2 text-sm font-medium text-success-ink">Goal met for today.</p>}

      <figure className="mt-5">
        <figcaption className="text-xs font-medium text-muted">Last 7 days</figcaption>
        <ol className="mt-2 grid grid-cols-7 gap-1.5">
          {week.map((day) => {
            const total = totals.get(day) ?? 0;
            const h = Math.max(3, Math.min(1, total / goal) * 40);
            return (
              <li key={day} className="flex flex-col items-center gap-1">
                <span className="sr-only">{`${formatDay(day)}: ${total} sent`}</span>
                <span className="flex h-10 w-full items-end">
                  <span
                    className={`w-full rounded-sm ${total >= goal ? "bg-accent" : "bg-bar-quiet"}`}
                    style={{ height: `${h}px` }}
                  />
                </span>
                <span className={`text-xs ${day === today ? "font-semibold text-ink" : "text-muted"}`} aria-hidden>
                  {WEEKDAY.format(new Date(`${day}T00:00:00Z`))}
                </span>
              </li>
            );
          })}
        </ol>
      </figure>

      <ul className="mt-5 divide-y divide-line border-y border-line">
        {COUNTERS.map(({ field, label }) => (
          <li key={field} className="flex items-center justify-between gap-2 py-2">
            <span className="text-sm">{label}</span>
            <form action={bumpOutreach} className="flex items-center gap-1">
              <input type="hidden" name="field" value={field} />
              <SubmitButton
                name="delta"
                value="-1"
                aria-label={`One fewer: ${label}`}
                className="btn btn-icon"
                disabled={todayLog[field] === 0}
              >
                <Minus aria-hidden className="size-4" />
              </SubmitButton>
              <span className="tabular w-7 text-center text-sm font-semibold" aria-label={`${label} today`}>
                {todayLog[field]}
              </span>
              <SubmitButton name="delta" value="1" aria-label={`One more: ${label}`} className="btn btn-icon">
                <Plus aria-hidden className="size-4" />
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>

      <form action={setDailyGoal} className="mt-4 flex items-center gap-2 text-sm">
        <label htmlFor="daily_goal" className="label">
          Daily goal
        </label>
        <input id="daily_goal" name="daily_goal" type="number" min={1} max={100} defaultValue={goal} className="field w-20 py-1.5" />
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
    <ul className="divide-y divide-line text-sm">
      {data.map((i) => (
        <li key={i.id} className="flex justify-between gap-3 px-5 py-3">
          <span className="min-w-0">
            {i.contact && (
              <Link href={`/contacts/${i.contact.id}`} className="font-medium hover:underline">
                {i.contact.full_name}
              </Link>
            )}
            <span className="text-muted"> · {i.summary || KIND_LABEL[i.kind]}</span>
          </span>
          <span className="tabular shrink-0 text-muted">{describeAgo(dayOf(i.occurred_at), today)}</span>
        </li>
      ))}
    </ul>
  );
}
