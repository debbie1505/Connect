import { describe, expect, it } from "vitest";
import { gaps, linkedInPeopleSearch, roleGroup } from "./company-coverage";

describe("roleGroup", () => {
  it.each([
    ["Technical Recruiter", "recruiting"],
    ["University Recruiting Lead", "recruiting"],
    ["Talent Acquisition Partner", "recruiting"],
    ["Engineering Manager", "leadership"],
    ["Director of Platform", "leadership"],
    ["Co-Founder & CTO", "leadership"],
    ["Software Engineer II", "engineering"],
    ["Senior SWE", "engineering"],
    ["Software Engineering Intern", "engineering"],
    ["Data Scientist", "engineering"],
    ["Product Designer", "other"],
    [null, "other"],
  ])("%s → %s", (role, group) => expect(roleGroup(role)).toBe(group));
});

it("gaps lists the key roles missing", () => {
  expect(gaps(["Software Engineer", "Product Manager"]).map((g) => g.group)).toEqual(["recruiting"]);
  expect(gaps([]).map((g) => g.group)).toEqual(["recruiting", "engineering", "leadership"]);
});

it("linkedInPeopleSearch encodes keywords", () => {
  expect(linkedInPeopleSearch(" Stripe recruiter ")).toBe("https://www.linkedin.com/search/results/people/?keywords=Stripe%20recruiter");
});
