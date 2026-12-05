import { describe, expect, it } from "vitest";
import { compactPaths, currentJob, normalizeDomain, villageProblem } from "./village-data";

const profile = (first: string, last: string) => ({
  first_name: first,
  last_name: last,
  linkedin_url: `https://www.linkedin.com/in/${first.toLowerCase()}`,
  headline: `${first}'s headline`,
});

describe("normalizeDomain", () => {
  it.each([
    ["stripe.com", "stripe.com"],
    ["https://www.Stripe.com/about", "stripe.com"],
    ["  WWW.figma.com ", "figma.com"],
    ["jobs.netflix.com", "jobs.netflix.com"],
  ])("%s → %s", (input, expected) => expect(normalizeDomain(input)).toBe(expected));

  it.each(["Stripe", "", "stripe com", "linkedin.com/company/stripe", "https://www.linkedin.com/in/x", "a.b", null])(
    "rejects %s",
    (input) => expect(normalizeDomain(input)).toBeNull(),
  );
});

describe("compactPaths", () => {
  it("keeps the introducer, strength and first reason, up to `keep` paths", () => {
    const raw = {
      count: 5,
      paths: [1, 2, 3, 4].map((n) => ({
        degree: 2 as const,
        starters: [{ profile: profile("You", "Self"), is_current_user: true }],
        introducer: {
          profile: profile(`Maya${n}`, "Chen"),
          score_label: "Very Good",
          score_meta: [{ title: "Coworkers", description: "Worked together at Stripe" }],
        },
        score_meta: [],
      })),
    };
    const out = compactPaths(raw, 3);
    expect(out.count).toBe(5);
    expect(out.paths).toHaveLength(3);
    expect(out.paths[0]).toEqual({
      name: "Maya1 Chen",
      linkedin_url: "https://www.linkedin.com/in/maya1",
      headline: "Maya1's headline",
      degree: 2,
      strength: "Very Good",
      reason: "Worked together at Stripe",
      via: null,
    });
  });

  it("names the teammate a path starts from when it isn't you", () => {
    const out = compactPaths({
      count: 1,
      paths: [
        {
          degree: 3,
          starters: [{ profile: profile("Ana", "Lee"), is_current_user: false }],
          introducer: { profile: profile("Ben", "Ortiz"), score_label: "Good", score_meta: [] },
          score_meta: [],
        },
      ],
    });
    expect(out.paths[0].via).toBe("Ana Lee");
    expect(out.paths[0].reason).toBeNull();
  });

  it("treats null (no person found) as no paths", () => {
    expect(compactPaths(null)).toEqual({ count: 0, paths: [] });
  });
});

describe("currentJob", () => {
  const job = (title: string, end: string | null, domain: string | null) => ({
    title,
    end_date: end,
    company: { name: `${title} Co`, domain },
  });

  it("prefers work_relevant, then the open job", () => {
    expect(currentJob({ headline: "h", work_relevant: job("PM", null, "stripe.com"), work_history: [] })).toEqual({
      role: "PM",
      company: "PM Co",
      company_domain: "stripe.com",
    });
    const fromHistory = currentJob({ headline: "h", work_relevant: null, work_history: [job("Old", "2020", null), job("Eng", null, "www.figma.com")] });
    expect(fromHistory).toEqual({ role: "Eng", company: "Eng Co", company_domain: "figma.com" });
  });

  it("falls back to the headline when there's no job", () => {
    expect(currentJob({ headline: "Student at RIT", work_relevant: null, work_history: [] })).toEqual({
      role: "Student at RIT",
      company: null,
      company_domain: null,
    });
  });
});

describe("villageProblem", () => {
  it("gives the top-up link when out of credits", () => {
    expect(villageProblem({ code: "out_of_credits", topupUrl: "https://village.ai/topup" })).toEqual({
      message: "Your Village account is out of credits.",
      url: "https://village.ai/topup",
    });
  });
  it("sends revoked access back to sign-in", () => {
    expect(villageProblem({ code: "grant_required" }).url).toBe("/auth/village");
  });
  it("has a generic message for anything else", () => {
    expect(villageProblem(new Error("boom")).url).toBeUndefined();
  });
});
