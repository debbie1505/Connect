import { describe, expect, it } from "vitest";
import { checkPassword } from "./password";

const failedIds = (pw: string, ctx = {}) => checkPassword(pw, ctx).failed.map((r) => r.id);

describe("checkPassword", () => {
  it("accepts a long, varied password", () => {
    expect(checkPassword("Tangerine-Rocket7!Harbor").ok).toBe(true);
  });

  it("requires 12+ characters", () => {
    expect(failedIds("Ab1!xyzq")).toContain("length");
  });

  it("requires each character class", () => {
    expect(failedIds("tangerine-rocket7!")).toContain("upper");
    expect(failedIds("TANGERINE-ROCKET7!")).toContain("lower");
    expect(failedIds("Tangerine-Rocket!")).toContain("digit");
    expect(failedIds("TangerineRocket7x")).toContain("symbol");
  });

  it("only counts Supabase's symbol set, so app and server agree", () => {
    // A space or an emoji isn't in Supabase's list, so it can't satisfy the symbol rule.
    expect(failedIds("Tangerine Rocket7x")).toContain("symbol");
  });

  it("rejects triple repeats", () => {
    expect(failedIds("Tangerine-Rocket777")).toContain("repeat");
  });

  it.each(["Tangerine-1234x!", "Tangerine-dcba7!", "Tangerine-Qwer7!", "Tangerine-0987x!"])(
    "rejects sequences: %s",
    (pw) => {
      expect(failedIds(pw)).toContain("sequence");
    },
  );

  it("rejects banned words, case-insensitively", () => {
    expect(failedIds("MyPassword-Rocket7!")).toContain("personal");
  });

  it("rejects the user's email and name", () => {
    const ctx = { email: "taiwo.omoya16@example.com", name: "Taiwo Omoya" };
    expect(failedIds("Omoya-Rocket7!harbor", ctx)).toContain("personal");
    expect(failedIds("Rocket7!harborTAIWO", ctx)).toContain("personal");
    expect(checkPassword("Tangerine-Rocket7!Harbor", ctx).ok).toBe(true);
  });

  it("rejects passwords bcrypt would truncate (over 72 bytes)", () => {
    const long = "Tangerine-Rocket7!" + "x".repeat(30) + "y".repeat(30); // 78 bytes, but has "xxx"
    expect(failedIds(long)).toContain("max");
    // Multi-byte characters count as more than one byte.
    expect(failedIds("Aa1!" + "é".repeat(35))).toContain("max");
  });
});
