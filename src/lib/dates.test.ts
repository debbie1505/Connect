import { describe, expect, it } from "vitest";
import { applyAskOp, waitStatus, nextStepLabel } from "./asks";
import { addDays, dayIn, daysBetween, describeAgo, describeDue, greeting, hourIn, isValidTimeZone, streak } from "./dates";

describe("days", () => {
  it("uses the user's time zone, not the server's", () => {
    const now = new Date("2026-12-05T02:30:00Z"); // 9:30pm Dec 4 in New York
    expect(dayIn("America/New_York", now)).toBe("2026-12-04");
    expect(dayIn("UTC", now)).toBe("2026-12-05");
    expect(hourIn("America/New_York", now)).toBe(21);
  });

  it("validates time zones", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 5)).toBe("2027-01-04");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysBetween("2026-12-30", "2027-01-04")).toBe(5);
  });

  it("describes due dates and the past", () => {
    expect(describeDue("2026-12-04", "2026-12-04")).toBe("Due today");
    expect(describeDue("2026-12-01", "2026-12-04")).toBe("Overdue by 3 days");
    expect(describeDue("2026-12-03", "2026-12-04")).toBe("Overdue by 1 day");
    expect(describeDue("2026-12-05", "2026-12-04")).toBe("Due tomorrow");
    expect(describeAgo("2026-12-03", "2026-12-04")).toBe("yesterday");
    expect(describeAgo("2026-10-01", "2026-12-04")).toBe("2 months ago");
  });

  it("greets by hour", () => {
    expect(greeting(8)).toBe("Good morning");
    expect(greeting(14)).toBe("Good afternoon");
    expect(greeting(20)).toBe("Good evening");
  });
});

describe("streak", () => {
  const today = "2026-12-04";
  const totals = (entries: [string, number][]) => new Map(entries);

  it("counts consecutive met days including today", () => {
    expect(streak(totals([["2026-12-04", 5], ["2026-12-03", 6], ["2026-12-02", 5], ["2026-12-01", 1]]), 5, today)).toBe(3);
  });

  it("isn't broken by today being unfinished", () => {
    expect(streak(totals([["2026-12-04", 2], ["2026-12-03", 5], ["2026-12-02", 5]]), 5, today)).toBe(2);
  });

  it("is zero after a missed day", () => {
    expect(streak(totals([["2026-12-02", 5]]), 5, today)).toBe(0);
  });
});

describe("ask state machine", () => {
  const today = "2026-12-04";
  const planned = { status: "planned" as const, follow_ups: 0 };

  it("sending schedules the first follow-up in 5 days and logs it", () => {
    const u = applyAskOp(planned, "sent", today, "Referral at Stripe");
    expect(u).toMatchObject({ status: "asked", next_action_on: "2026-12-09", closed: false });
    expect(u.log?.summary).toBe("Asked: Referral at Stripe");
  });

  it("each follow-up counts and waits a week", () => {
    const u = applyAskOp({ status: "asked", follow_ups: 0 }, "followed_up", today, "x");
    expect(u).toMatchObject({ status: "following_up", follow_ups: 1, next_action_on: "2026-12-11" });
  });

  it("snoozing only moves the date", () => {
    const u = applyAskOp({ status: "asked", follow_ups: 1 }, "snooze", today, "x");
    expect(u).toMatchObject({ status: "asked", follow_ups: 1, next_action_on: "2026-12-07", log: null });
  });

  it("won and declined close the ask", () => {
    expect(applyAskOp(planned, "won", today, "x")).toMatchObject({ closed: true, next_action_on: null });
    expect(applyAskOp(planned, "declined", today, "x")).toMatchObject({ status: "declined", closed: true });
  });

  it("suggests letting go after two follow-ups", () => {
    expect(nextStepLabel(planned)).toBe("Send the ask");
    expect(nextStepLabel({ status: "asked", follow_ups: 0 })).toBe("Follow up");
    expect(nextStepLabel({ status: "following_up", follow_ups: 2 })).toMatch(/Close it/);
  });
});

describe("waitStatus", () => {
  const today = "2026-12-04";
  it("counts days waited against the 5-day mark after an ask", () => {
    // asked on Dec 1 → next action Dec 6
    expect(waitStatus({ status: "asked", follow_ups: 0, next_action_on: "2026-12-06" }, today)).toEqual({ waited: 3, mark: 5, over: 0 });
  });
  it("reports days over the mark", () => {
    expect(waitStatus({ status: "asked", follow_ups: 0, next_action_on: "2026-12-02" }, today)).toEqual({ waited: 7, mark: 5, over: 2 });
  });
  it("uses the 7-day mark after a follow-up", () => {
    expect(waitStatus({ status: "following_up", follow_ups: 1, next_action_on: "2026-12-04" }, today)).toEqual({ waited: 7, mark: 7, over: 0 });
  });
  it("treats unsent asks as not waiting yet", () => {
    expect(waitStatus({ status: "planned", follow_ups: 0, next_action_on: "2026-12-04" }, today)).toEqual({ waited: 0, mark: 0, over: 0 });
    expect(waitStatus({ status: "planned", follow_ups: 0, next_action_on: "2026-12-01" }, today).over).toBe(3);
  });
  it("never goes negative after a long snooze", () => {
    expect(waitStatus({ status: "asked", follow_ups: 0, next_action_on: "2026-12-20" }, today).waited).toBe(0);
  });
});
