import { describe, expect, it } from "vitest";
import { detectJobChanges, jobLine } from "./job-changes";

const known = [
  { id: "1", linkedin_url: "u/priya", company: "Acme Inc.", role: "Intern" },
  { id: "2", linkedin_url: "u/marcus", company: "Stripe", role: "Engineer" },
  { id: "3", linkedin_url: "u/lee", company: null, role: null },
  { id: "4", linkedin_url: "u/sam", company: "Figma", role: "Designer" },
];

describe("detectJobChanges", () => {
  it("finds new companies and promotions", () => {
    const got = detectJobChanges(known, [
      { linkedin_url: "u/priya", company: "Stripe", role: "Software Engineer" },
      { linkedin_url: "u/marcus", company: "Stripe, Inc.", role: "Senior Engineer" },
    ]);
    expect(got).toEqual([
      { contact_id: "1", old_company: "Acme Inc.", old_role: "Intern", new_company: "Stripe", new_role: "Software Engineer" },
      { contact_id: "2", old_company: "Stripe", old_role: "Engineer", new_company: "Stripe, Inc.", new_role: "Senior Engineer" },
    ]);
  });

  it("ignores the same job written differently, hidden companies, new detail and strangers", () => {
    const got = detectJobChanges(known, [
      { linkedin_url: "u/priya", company: "ACME", role: "intern " },
      { linkedin_url: "u/sam", company: null, role: null },
      { linkedin_url: "u/lee", company: "Google", role: "PM" },
      { linkedin_url: "u/new", company: "Google", role: "PM" },
    ]);
    expect(got).toEqual([]);
  });
});

it("jobLine", () => {
  expect(jobLine("PM", "Google")).toBe("PM at Google");
  expect(jobLine(null, "Google")).toBe("Google");
});
