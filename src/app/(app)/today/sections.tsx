import { Deadline } from "@/components/deadline";
import { ArrowRight, ChevronDown, CircleCheck, MessageSquarePlus, Minus, Plus, Upload, UserPlus } from "lucide-react";
import { loadTargets, TargetList, type TargetRow } from "../grow/queue";
import Link from "next/link";
import { AskActions, primaryBtn, smallBtn } from "@/components/ask-actions";
import { OpenAndMark } from "@/components/open-and-mark";
import { SubmitButton } from "@/components/submit-button";
import { aiConfigured } from "@/lib/ai/claude";
import { ASK_KIND_LABEL, waitStatus, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { addDays, describeAgo, describeDue, formatDay, greeting, streak } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { Avatar, DueBadge, Empty, ReconnectBadge, Section } from "@/components/ui";
import { bumpOutreach, markAllSent, setDailyGoal, touchContact } from "./actions";

type ContactRef = { id: string; full_name: string; company: string | null } | null;

// ─── Greeting ─────────────────────────────────────────────────────────────────

export async function Greeting() {
  const [supabase, now] = await Promise.all([createClient(), userNow()]);
  const { data: profile } = await supabase.from("profiles").select("full_name").maybeSingle();
  const first = profile?.full_name?.trim().split(/\s+/)[0];
  return (
    <h1 className="page-title">
      {greeting(now.hour)}
      {first ? `, ${first}` : ""}
    </h1>
  );
}

// ─── Getting started (new users only) ─────────────────────────────────────────

const STEPS: { icon: typeof UserPlus; title: string; body: string; href?: string; cta?: string }[] = [
  { icon: UserPlus, title: "Add a person", body: "Save someone you talked to recently with Quick add and set how often to keep in touch.", href: "/today/add", cta: "Quick add" },
  { icon: MessageSquarePlus, title: "Add an ask", body: "A referral, an intro or some advice. Conexus schedules your follow-ups.", href: "/today/add", cta: "Add an ask" },
  { icon: Upload, title: "Import LinkedIn", body: "Bring in your existing connections in one step.", href: "/contacts/import", cta: "Import connections" },
];

export async function GettingStarted() {
  const supabase = await createClient();
  const { count } = await supabase.from("contacts").select("id", { count: "exact", head: true });
  if (count) return null;
  return (
    <section aria-labelledby="getting-started" className="card p-6">
      <h2 id="getting-started" className="text-base font-semibold">
        Welcome to Conexus
      </h2>
      <p className="mt-1 text-sm text-muted">Today fills up as you add people. Start with any of these:</p>
      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body, href, cta }) => (
          <li key={title} className="rounded-lg border border-line p-4">
            <Icon aria-hidden className="size-5 text-accent" />
            <p className="mt-3 text-sm font-semibold">{title}</p>
            <p className="mt-1 text-sm text-muted">{body}</p>
            {href && (
              <Link href={href} className="link mt-2 inline-flex items-center gap-1 text-sm">
                {cta} <ArrowRight aria-hidden className="size-3.5" />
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
  deadline: string | null;
  /** Set when Gmail saw them write back on this ask (DueAsks turns it into the user's local day). */
  replied_at?: string | null;
  contact: ContactRef;
};

export async function DueAsks() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const { data } = await supabase
    .from("asks")
    .select("id, title, kind, status, follow_ups, next_action_on, deadline, replied_at, contact:contacts(id, full_name, company)")
    .is("closed_at", null)
    .lte("next_action_on", addDays(today, 7))
    .order("next_action_on")
    .limit(30)
    .returns<AskRow[]>();

  // The reply's day in the user's time zone, for "replied yesterday".
  const local = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));
  const due = (data ?? []).filter((a) => a.next_action_on <= today).map((a) => ({ ...a, replied_at: a.replied_at ? local(a.replied_at) : null }));
  return <DueList due={due} upcoming={(data ?? []).length - due.length} today={today} drafts={aiConfigured()} />;
}

export function DueList({
  due,
  upcoming,
  today,
  drafts = false,
}: {
  due: AskRow[];
  upcoming: number;
  today: string;
  /** Link each row to an AI draft of the message (when AI is set up). */
  drafts?: boolean;
}) {
  if (!due.length) {
    return (
      <Empty>
        Nothing due{upcoming ? `. ${upcoming} coming up this week` : ""}.{" "}
        <Link href="/today/add" className="link">
          Add an ask
        </Link>{" "}
        and its follow-ups will appear here on the right day.
      </Empty>
    );
  }

  const planned = due.filter((a) => a.status === "planned");
  return (
    <>
      {planned.length >= 2 && (
        <RowForm action={markAllSent} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg px-6 py-3">
          {planned.map((a) => (
            <input key={a.id} type="hidden" name="id" value={a.id} />
          ))}
          <p className="text-sm text-muted">{planned.length} asks are ready to send.</p>
          <SubmitButton pendingLabel="Saving…" className={smallBtn}>
            I sent all {planned.length}
          </SubmitButton>
        </RowForm>
      )}
      <ul className="divide-y divide-line">
        {due.map((ask, i) => {
          const overdue = ask.next_action_on < today;
          const split = waitStatus(ask, today);
          const name = ask.contact?.full_name ?? "Unknown contact";
          return (
            <RowMotion key={ask.id}>
              <li id={`ask-${ask.id}`} data-row tabIndex={-1} className="flex gap-4 px-6 py-5">
                <Avatar name={name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
                  <p className="mt-1 text-sm">
                    <span className="tag mr-1.5">{ASK_KIND_LABEL[ask.kind]}</span>
                    {ask.title}
                  </p>
                  {ask.deadline && (
                    <p className="mt-1">
                      <Deadline deadline={ask.deadline} today={today} />
                    </p>
                  )}
                  {ask.replied_at && (
                    <p className="mt-1.5 text-sm font-medium text-success-ink">
                      {name.split(" ")[0]} replied by email {describeAgo(ask.replied_at, today)}. How did it go?
                    </p>
                  )}
                  {!ask.replied_at && (
<p className="mt-1.5 text-sm text-muted">
                    Next: {nextStepLabel(ask)}
                    {drafts && ask.contact && (
                      <>
                        {" · "}
                        <Link href={`/contacts/${ask.contact.id}?draft=ask:${ask.id}`} className="link">
                          Draft it<span className="sr-only"> for {name}</span>
                        </Link>
                      </>
                    )}
                    {split.mark > 0 && <span className="block sm:inline"><span className="hidden sm:inline"> · </span>{waitText(ask, split.waited, split.mark)}</span>}
                  </p>
)}
                  <AskActions id={ask.id} status={ask.status} emphasis={i === 0} replied={!!ask.replied_at} />
                </div>
              </li>
            </RowMotion>
          );
        })}
      </ul>
      {upcoming > 0 && (
        <p className="border-t border-line bg-bg px-6 py-4 text-sm text-muted">
          {upcoming} more {upcoming === 1 ? "ask" : "asks"} coming up this week.
        </p>
      )}
    </>
  );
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
  linkedin_url?: string | null;
};

export async function Reconnect() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const [{ data }, { count: dueCount }] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, full_name, company, role, last_touch_at, next_touch_on, linkedin_url")
      .lte("next_touch_on", today)
      .order("next_touch_on")
      .limit(8)
      .returns<ReconnectRow[]>(),
    supabase.from("asks").select("id", { count: "exact", head: true }).is("closed_at", null).lte("next_action_on", today),
  ]);
  return <ReconnectList rows={data ?? []} today={today} timeZone={timeZone} emphasisTaken={(dueCount ?? 0) > 0} drafts={aiConfigured()} />;
}

// ─── Done for today ───────────────────────────────────────────────────────────

/** Shown when nothing is due, no one needs a check-in, and the outreach goal is met: a finish line. */
export async function AllDone() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const [{ count: due }, { count: reconnect }, { data: profile }, { data: log }, { count: week }] = await Promise.all([
    supabase.from("asks").select("id", { count: "exact", head: true }).is("closed_at", null).lte("next_action_on", today),
    supabase.from("contacts").select("id", { count: "exact", head: true }).lte("next_touch_on", today),
    supabase.from("profiles").select("daily_goal").maybeSingle(),
    supabase.from("daily_logs").select("requests, messages").eq("day", today).maybeSingle(),
    supabase
      .from("asks")
      .select("id", { count: "exact", head: true })
      .is("closed_at", null)
      .gt("next_action_on", today)
      .lte("next_action_on", addDays(today, 7)),
  ]);
  const sent = (log?.requests ?? 0) + (log?.messages ?? 0);
  if (due || reconnect || sent < (profile?.daily_goal ?? 5)) return null;
  return (
    <section aria-labelledby="all-done" className="card flex items-start gap-4 p-6">
      <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-success" />
      <div>
        <h2 id="all-done" className="section-title">
          You&apos;re done for today
        </h2>
        <p className="mt-1 text-[0.9375rem] text-muted">
          Nothing due, everyone&apos;s been checked in on, and you hit your outreach goal.
          {week ? ` ${week} ${week === 1 ? "ask comes" : "asks come"} up later this week.` : ""}
        </p>
      </div>
    </section>
  );
}

export function ReconnectList({
  rows: data,
  today,
  timeZone,
  emphasisTaken = false,
  drafts = false,
}: {
  rows: ReconnectRow[];
  today: string;
  timeZone: string;
  /** True when Due today already has the screen's one filled button. */
  emphasisTaken?: boolean;
  /** Link each row to an AI draft of a check-in (when AI is set up). */
  drafts?: boolean;
}) {
  if (!data.length) {
    return (
      <Empty>
        No one to reconnect with today. Give a contact a keep-in-touch cadence on their page and they&apos;ll show up here
        when it&apos;s time.
      </Empty>
    );
  }

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul className="divide-y divide-line">
      {data.map((c, i) => (
        <RowMotion key={c.id}>
          <li id={`reconnect-${c.id}`} data-row tabIndex={-1} className="flex gap-4 px-6 py-5">
            <Avatar name={c.full_name} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                  {c.full_name}
                </Link>
                <ReconnectBadge label={describeDue(c.next_touch_on, today)} />
              </div>
              <p className="text-sm text-muted">{[c.role, c.company].filter(Boolean).join(" at ") || "No role yet"}</p>
              <p className="mt-1 text-sm text-ink">
                {c.last_touch_at ? `Last in touch ${describeAgo(dayOf(c.last_touch_at), today)}` : "No conversation logged yet"}
                {drafts && (
                  <>
                    {" · "}
                    <Link href={`/contacts/${c.id}?draft=check_in`} className="link">
                      Draft a check-in<span className="sr-only"> for {c.full_name}</span>
                    </Link>
                  </>
                )}
              </p>
              <RowForm action={touchContact} className="mt-4 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={c.id} />
                {c.linkedin_url?.startsWith("https://") ? (
                  <>
                    <OpenAndMark href={c.linkedin_url} name="op" value="touched" className={i === 0 && !emphasisTaken ? primaryBtn : smallBtn}>
                      Message on LinkedIn
                    </OpenAndMark>
                    <SubmitButton name="op" value="touched" pendingLabel="Saving…" className={smallBtn}>
                      Reached out elsewhere
                    </SubmitButton>
                  </>
                ) : (
                  <SubmitButton name="op" value="touched" pendingLabel="Saving…" className={i === 0 && !emphasisTaken ? primaryBtn : smallBtn}>
                    I reached out
                  </SubmitButton>
                )}
                <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={`${smallBtn} btn-ghost`}>
                  Remind me next week
                </SubmitButton>
              </RowForm>
            </div>
          </li>
        </RowMotion>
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

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

export async function Outreach() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const [{ data: profile }, { data: logs }, next] = await Promise.all([
    supabase.from("profiles").select("daily_goal").maybeSingle(),
    supabase
      .from("daily_logs")
      .select("day, requests, messages, accepts")
      .gte("day", addDays(today, -90))
      .returns<LogRow[]>(),
    loadTargets("queued", 2),
  ]);
  // New users see this once they've started reaching out (or queued someone on Grow): before
  // that, a goal, a counter and a 7-day chart are one more thing to learn on an empty Today.
  if (!started(logs ?? []) && !next.length) return null;
  return (
    <Section title="Today's outreach" hint="Connection requests and messages you send count toward your daily goal." flush>
      <OutreachLog goal={profile?.daily_goal ?? 5} logs={logs ?? []} today={today} next={next} />
    </Section>
  );
}

const started = (logs: LogRow[]) => logs.some((l) => l.requests + l.messages > 0);

/** "3 of 5 sent today · 2-day streak": the one-line summary under Today's greeting. */
export async function OutreachSummary() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const [{ data: profile }, { data: logs }] = await Promise.all([
    supabase.from("profiles").select("daily_goal").maybeSingle(),
    supabase.from("daily_logs").select("day, requests, messages, accepts").gte("day", addDays(today, -90)).returns<LogRow[]>(),
  ]);
  if (!started(logs ?? [])) return <>{formatDay(today)}</>;
  const goal = profile?.daily_goal ?? 5;
  const totals = new Map((logs ?? []).map((l) => [l.day, l.requests + l.messages]));
  const done = totals.get(today) ?? 0;
  const days = streak(totals, goal, today);
  return (
    <>
      {formatDay(today)} ·{" "}
      <span className="tabular">
        {done} of {goal} sent today
      </span>
      {days > 0 && <span className="tabular"> · {days}-day streak</span>}
    </>
  );
}

export function OutreachLog({ goal, logs, today, next = [] }: { goal: number; logs: LogRow[]; today: string; next?: TargetRow[] }) {
  // Outreach = what you sent. Accepts are tracked but don't count toward the goal: you can't control them.
  const totals = new Map(logs.map((l) => [l.day, l.requests + l.messages]));
  const todayLog = logs.find((l) => l.day === today) ?? { requests: 0, messages: 0, accepts: 0 };
  const done = todayLog.requests + todayLog.messages;
  const met = done >= goal;
  const pct = Math.min(100, Math.round((done / goal) * 100));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <>
      <div className="px-6 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p>
            <span className="tabular text-2xl font-semibold tracking-tight">{done}</span>
            <span className="text-muted"> of {goal} sent today</span>
          </p>
          <p className={`text-sm ${met ? "font-medium text-success-ink" : "text-muted"}`}>
            {met ? "Goal met for today." : `${goal - done} to go`}
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Today's outreach goal"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuetext={`${done} of ${goal} sent today`}
          className="mt-3 h-2 overflow-hidden rounded-full bg-subtle"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 ease-out ${met ? "bg-success" : "bg-accent"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {next.length > 0 && !met && (
        <div className="border-t border-line">
          <p className="px-6 pt-4 text-sm font-medium text-muted">Next people to reach</p>
          <TargetList targets={next} paths={new Map()} compact />
        </div>
      )}

      <details className="group border-t border-line">
        <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-[0.9375rem] font-medium hover:bg-subtle [&::-webkit-details-marker]:hidden">
          Log outreach by hand
          <ChevronDown aria-hidden className="size-4 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 px-6 pb-6">
          <p className="text-sm text-muted">
            Asks and follow-ups you mark sent, check-ins, and requests you mark on Grow count on their own. Use these for anything else you sent.
          </p>
          <ul className="grid gap-3 sm:grid-cols-3">
        {COUNTERS.map(({ field, label }) => (
          <li key={field} className="flex items-center justify-between gap-2 rounded-lg border border-line px-4 py-3 sm:flex-col sm:items-start sm:gap-3">
            <span className="text-sm text-muted">{label}</span>
            <RowForm action={bumpOutreach} motion={false} className="flex items-center gap-1">
              <input type="hidden" name="field" value={field} />
              <SubmitButton
                name="delta"
                value="-1"
                aria-label={`One fewer: ${label}`}
                className="btn btn-icon size-11"
                disabled={todayLog[field] === 0}
              >
                <Minus aria-hidden className="size-4" />
              </SubmitButton>
              <output className="tabular w-9 text-center text-lg font-semibold">
                {todayLog[field]}
                <span className="sr-only"> {label.toLowerCase()} today</span>
              </output>
              <SubmitButton name="delta" value="1" aria-label={`One more: ${label}`} className="btn btn-icon size-11">
                <Plus aria-hidden className="size-4" />
              </SubmitButton>
            </RowForm>
          </li>
        ))}
          </ul>
          <figure className="max-w-md">
              <figcaption className="text-xs font-medium text-muted">Last 7 days · full green bars met your goal</figcaption>
              <ol className="mt-2 grid grid-cols-7 gap-1.5">
                {week.map((day) => {
                  const total = totals.get(day) ?? 0;
                  const h = Math.max(3, Math.min(1, total / goal) * 40);
                  return (
                    <li key={day} className="flex flex-col items-center gap-1">
                      <span className="sr-only">{`${formatDay(day)}: ${total} sent${total >= goal ? ", goal met" : ""}`}</span>
                      <span className="flex h-10 w-full items-end">
                        <span
                          className={`w-full rounded-sm ${total >= goal ? "bg-success-ink" : "bg-bar-quiet"}`}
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
        </div>
      </details>
    </>
  );
}

/** The daily outreach goal. Lives in Settings: you set it once, not every day. */
export async function DailyGoalForm() {
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("daily_goal").maybeSingle();
  return (
    <RowForm action={setDailyGoal} motion={false} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="daily_goal" className="label">
          Requests and messages per day
        </label>
        <input id="daily_goal" name="daily_goal" type="number" min={1} max={100} defaultValue={profile?.daily_goal ?? 5} className="field w-28" />
      </div>
      <SubmitButton pendingLabel="Saving…" className="btn btn-lg">
        Save
      </SubmitButton>
    </RowForm>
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

export async function Recent({ limit = 6, page = 1 }: { limit?: number; page?: number }) {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const from = (page - 1) * limit;
  // One extra row tells us whether there's an older page.
  const { data } = await supabase
    .from("interactions")
    .select("id, kind, summary, occurred_at, contact:contacts(id, full_name, company)")
    .order("occurred_at", { ascending: false })
    .range(from, from + limit)
    .returns<RecentRow[]>();
  const rows = (data ?? []).slice(0, limit);
  const more = (data ?? []).length > limit;
  return (
    <>
      <RecentList rows={rows} today={today} timeZone={timeZone} />
      {(more || page > 1) && (
        <nav aria-label="Pages" className="flex items-center justify-between border-t border-line px-6 py-4 text-sm">
          {page > 1 ? (
            <Link href={page === 2 ? "/activity" : `/activity?page=${page - 1}`} className="link">
              Newer
            </Link>
          ) : (
            <span />
          )}
          {more && (
            <Link href={`/activity?page=${page + 1}`} className="link">
              Older
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

export function RecentList({ rows: data, today, timeZone }: { rows: RecentRow[]; today: string; timeZone: string }) {
  if (!data.length) return <Empty>Your activity will show up here as you log outreach and follow-ups.</Empty>;

  const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));

  return (
    <ul className="divide-y divide-line text-sm">
      {data.map((i) => (
        <li key={i.id} className="flex justify-between gap-4 px-6 py-4">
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
