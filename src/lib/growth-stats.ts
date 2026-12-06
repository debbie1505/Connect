import { addDays, type Day } from "./dates";

// Growth stats for Grow → Progress. Pure functions, no I/O.

/** LinkedIn limits connection requests to roughly 100 a week; past that it can restrict the account. */
export const WEEKLY_INVITE_LIMIT = 100;
/** Warn a little before the limit. */
export const PACE_WARN_AT = 80;

/** The Monday on or before a day. */
export function weekStart(day: Day): Day {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

export type WeekRow = { week: Day; requests: number; accepted: number; thanked: number; chats: number; won: number };
type Metric = Exclude<keyof WeekRow, "week">;

/** The last `weeks` weeks, newest first, each with every metric counted from its dated events. */
export function weekly(today: Day, weeks: number, events: { day: Day; metric: Metric; n?: number }[]): WeekRow[] {
  const first = weekStart(today);
  const rows: WeekRow[] = Array.from({ length: weeks }, (_, i) => ({ week: addDays(first, -7 * i), requests: 0, accepted: 0, thanked: 0, chats: 0, won: 0 }));
  const byWeek = new Map(rows.map((r) => [r.week, r]));
  for (const e of events) {
    const row = byWeek.get(weekStart(e.day));
    if (row) row[e.metric] += e.n ?? 1;
  }
  return rows;
}

/**
 * Of the requests sent between 60 and 7 days ago (recent ones haven't had time), how many were
 * accepted. Null until there are at least 5, so one or two requests don't make a "rate".
 */
export function acceptance(today: Day, requested: { requested_on: Day; accepted: boolean }[]): { rate: number; accepted: number; sent: number } | null {
  const from = addDays(today, -60);
  const to = addDays(today, -7);
  const cohort = requested.filter((r) => r.requested_on >= from && r.requested_on <= to);
  if (cohort.length < 5) return null;
  const accepted = cohort.filter((r) => r.accepted).length;
  return { rate: accepted / cohort.length, accepted, sent: cohort.length };
}
