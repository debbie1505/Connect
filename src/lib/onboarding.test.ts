import { describe, expect, it } from "vitest";
import { firstTouchOffsets, nextStepHref, prevStepHref, stepFrom, stepIndex } from "./onboarding";

describe("steps", () => {
  it("falls back to the first step for anything unknown", () => {
    expect(stepFrom("network")).toBe("network");
    expect(stepFrom("nope")).toBe("you");
    expect(stepFrom(undefined)).toBe("you");
  });

  it("links forward and back, and stops at the ends", () => {
    expect(nextStepHref("you")).toBe("/welcome?step=profile");
    expect(nextStepHref("people")).toBeNull();
    expect(prevStepHref("you")).toBeNull();
    expect(prevStepHref("people")).toBe("/welcome?step=network");
    expect(stepIndex("people")).toBe(3);
  });
});

describe("firstTouchOffsets", () => {
  it("puts two people on each day, starting today", () => {
    expect(firstTouchOffsets(5)).toEqual([0, 0, 1, 1, 2]);
    expect(firstTouchOffsets(0)).toEqual([]);
  });
});
