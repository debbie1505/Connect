"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { saveTimeZone } from "@/lib/email-settings";

/**
 * Tells the server the browser's time zone, so "today" and "good morning" match the user's clock:
 * a cookie for page renders, and the profile for the morning digest (sent with no browser around).
 */
export function TimezoneSync() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const current = document.cookie.match(/(?:^|; )tz=([^;]*)/)?.[1];
    if (tz && decodeURIComponent(current ?? "") !== tz) {
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh(); // re-render with the right day
    }
    // Once per browser session (sessionStorage, so a different account in the same browser saves too).
    if (tz && sessionStorage.getItem("tz-saved") !== tz) {
      saveTimeZone(tz)
        .then(() => sessionStorage.setItem("tz-saved", tz))
        .catch(() => {}); // tries again next visit
    }
  }, [router]);
  return null;
}
