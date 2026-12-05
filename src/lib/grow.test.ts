import { describe, expect, it } from "vitest";
import { companyKey, warmPathsByCompany, warmPathsFor, type PathContact } from "./grow";

describe("companyKey", () => {
  it.each([
    ["Stripe", "stripe"],
    ["Stripe, Inc.", "stripe"],
    ["STRIPE INC", "stripe"],
    ["  Capital One  ", "capital one"],
    ["The Vanguard Group", "vanguard group"],
    ["Johnson & Johnson", "johnson and johnson"],
    ["Ernst & Young LLP", "ernst and young llp"],
    ["Acme Co., Ltd.", "acme"],
    ["Widgets L.L.C.", "widgets"],
    ["booking.com", "booking com"],
    ["Co", "co"],
    ["The", "the"],
    ["Nestlé S.A.", "nestlé"],
  ])("%s → %s", (input, expected) => {
    expect(companyKey(input)).toBe(expected);
  });

  it("returns null for blank input", () => {
    expect(companyKey(null)).toBeNull();
    expect(companyKey("")).toBeNull();
    expect(companyKey(" , . ")).toBeNull();
  });
});

describe("warm paths", () => {
  const c = (id: string, full_name: string, company: string | null, last_touch_at: string | null = null): PathContact => ({
    id,
    full_name,
    role: null,
    company,
    last_touch_at,
  });
  const paths = warmPathsByCompany([
    c("1", "Zoe Adams", "Stripe, Inc."),
    c("2", "Maya Chen", "stripe", "2026-11-01T00:00:00Z"),
    c("3", "Ben Ortiz", "Stripe", "2026-12-01T00:00:00Z"),
    c("4", "Ann Lee", "Stripe"),
    c("5", "No Company", null),
    c("6", "Sam Okafor", "Capital One"),
  ]);

  it("groups contacts by company, warmest first", () => {
    expect(warmPathsFor({ company: "STRIPE" }, paths).map((p) => p.full_name)).toEqual([
      "Ben Ortiz",
      "Maya Chen",
      "Ann Lee",
      "Zoe Adams",
    ]);
  });

  it("leaves out the target's own contact", () => {
    expect(warmPathsFor({ company: "Stripe", contact_id: "3" }, paths).map((p) => p.id)).toEqual(["2", "4", "1"]);
  });

  it("finds nobody for an unknown or missing company", () => {
    expect(warmPathsFor({ company: "Figma" }, paths)).toEqual([]);
    expect(warmPathsFor({ company: null }, paths)).toEqual([]);
  });
});
