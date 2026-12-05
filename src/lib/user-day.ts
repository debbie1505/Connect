import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { dayIn, hourIn, isValidTimeZone, type Day } from "./dates";

export const TZ_COOKIE = "tz";

/**
 * The user's local day and hour. The browser reports its time zone in a cookie
 * (see components/timezone-sync.tsx); until it has, we fall back to UTC.
 */
export async function userNow(): Promise<{ today: Day; hour: number; timeZone: string }> {
  const raw = (await cookies()).get(TZ_COOKIE)?.value;
  await io(); // reading the clock is per-request work (Cache Components)
  const timeZone = isValidTimeZone(raw) ? raw : "UTC";
  const now = new Date();
  return { today: dayIn(timeZone, now), hour: hourIn(timeZone, now), timeZone };
}
