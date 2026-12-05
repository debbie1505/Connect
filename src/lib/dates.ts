/**
 * Calendar-day helpers. "Today" means the user's local day, not the server's (the server runs in
 * UTC, so at 9pm in New York it's already tomorrow there). Days are plain "YYYY-MM-DD" strings so
 * they compare with < and > and match Postgres `date` columns exactly.
 */

export type Day = string; // "YYYY-MM-DD"

export function isValidTimeZone(tz: string | undefined | null): tz is string {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar day it is right now in `timeZone`. */
export function dayIn(timeZone: string, now: Date): Day {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Hour of day (0–23) in `timeZone`. */
export function hourIn(timeZone: string, now: Date): number {
  const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now);
  return Number(h) % 24;
}

export function addDays(day: Day, n: number): Day {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function greeting(hour: number): string {
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "Tuesday, December 8" for a Day, independent of the server's time zone. */
export function formatDay(day: Day): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${day}T00:00:00Z`));
}

/** "Due today", "Overdue by 2 days", "Due tomorrow", "In 4 days". */
export function describeDue(due: Day, today: Day): string {
  const diff = daysBetween(today, due);
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff > 1) return `In ${diff} days`;
  return diff === -1 ? "Overdue by 1 day" : `Overdue by ${-diff} days`;
}

/** "today", "yesterday", "3 days ago", "2 months ago" for a past Day. */
export function describeAgo(day: Day, today: Day): string {
  const diff = daysBetween(day, today);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 30) return `${diff} days ago`;
  if (diff < 365) return `${Math.floor(diff / 30)} month${diff < 60 ? "" : "s"} ago`;
  return `${Math.floor(diff / 365)} year${diff < 730 ? "" : "s"} ago`;
}

/**
 * Consecutive days, ending today, on which outreach met the goal.
 * If today isn't met *yet*, the streak counts up to yesterday (it's not broken until the day ends).
 */
export function streak(totals: Map<Day, number>, goal: number, today: Day): number {
  if (goal <= 0) return 0;
  let day = (totals.get(today) ?? 0) >= goal ? today : addDays(today, -1);
  let count = 0;
  while ((totals.get(day) ?? 0) >= goal) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
