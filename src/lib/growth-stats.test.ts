import { describe, expect, it } from "vitest";
import { acceptance, weekly, weekStart } from "./growth-stats";

it("weekStart is the Monday on or before", () => {
  expect(weekStart("2026-12-05")).toBe("2026-11-30"); // Saturday
  expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday
  expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
});

describe("weekly", () => {
  it("buckets events into weeks, newest first, ignoring older ones", () => {
    const rows = weekly("2026-12-05", 2, [
      { day: "2026-12-01", metric: "requests", n: 3 },
      { day: "2026-12-05", metric: "accepted" },
      { day: "2026-11-24", metric: "won" },
      { day: "2026-11-01", metric: "requests", n: 9 },
    ]);
    expect(rows).toEqual([
      { week: "2026-11-30", requests: 3, accepted: 1, thanked: 0, chats: 0, won: 0 },
      { week: "2026-11-23", requests: 0, accepted: 0, thanked: 0, chats: 0, won: 1 },
    ]);
  });
});

describe("acceptance", () => {
  const r = (d: string, accepted: boolean) => ({ requested_on: d, accepted });
  it("uses requests 7 to 60 days old", () => {
    const rows = [r("2026-11-01", true), r("2026-11-02", true), r("2026-11-03", false), r("2026-11-10", false), r("2026-11-20", true), r("2026-12-04", true), r("2026-09-01", true)];
    expect(acceptance("2026-12-05", rows)).toEqual({ rate: 3 / 5, accepted: 3, sent: 5 });
  });
  it("needs at least 5", () => expect(acceptance("2026-12-05", [r("2026-11-01", true)])).toBeNull());
});
