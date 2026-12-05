import { describe, expect, it } from "vitest";
import { deadlineLabel, fitDeadline } from "./asks";

const today = "2026-12-08";

describe("fitDeadline", () => {
  it("sends an unsent ask a week before the deadline", () => {
    expect(fitDeadline("2026-12-20", "2026-12-18", "planned", today)).toBe("2026-12-11");
  });

  it("follows up at least 3 days before the deadline", () => {
    expect(fitDeadline("2026-12-15", "2026-12-16", "asked", today)).toBe("2026-12-13");
  });

  it("never moves a step later, or before today, and leaves overdue steps alone", () => {
    expect(fitDeadline("2026-12-09", "2026-12-30", "planned", today)).toBe("2026-12-09");
    expect(fitDeadline("2026-12-20", "2026-12-10", "planned", today)).toBe(today);
    expect(fitDeadline("2026-12-05", "2026-12-10", "asked", today)).toBe("2026-12-05");
  });

  it("ignores closed asks and asks without a deadline", () => {
    expect(fitDeadline("2026-12-20", null, "planned", today)).toBe("2026-12-20");
    expect(fitDeadline(null, "2026-12-10", "won", today)).toBeNull();
  });
});

describe("deadlineLabel", () => {
  it("counts down, then says when it's passed", () => {
    expect(deadlineLabel("2026-12-08", today)).toBe("Deadline today");
    expect(deadlineLabel("2026-12-09", today)).toBe("Deadline tomorrow");
    expect(deadlineLabel("2026-12-15", today)).toBe("Deadline in 7 days");
    expect(deadlineLabel("2027-01-15", today)).toBe("Deadline Friday, January 15");
    expect(deadlineLabel("2026-12-01", today)).toBe("Deadline passed");
  });
});
