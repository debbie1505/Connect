import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Vercel Schedules calls path targets with `Authorization: Bearer $CRON_SECRET`. Anyone else is refused. */
export function cronAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === want.length && timingSafeEqual(got, want);
}
