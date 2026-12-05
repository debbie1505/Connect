import { describe, expect, it } from "vitest";
import { exportDate, parseProfileExport } from "./linkedin-profile";

const profile = `First Name,Last Name,Maiden Name,Address,Birth Date,Headline,Summary,Industry,Zip Code,Geo Location
Sam,Lee,,"12 Main St, Rochester",Jan 1 2004,CS student at RIT,"I build things.",Software,14623,"Rochester, New York"`;
const positions = `Company Name,Title,Description,Location,Started On,Finished On
Initech,Intern,"Built dashboards",Remote,Jun 2024,Aug 2024
Acme,Software Engineer,,NYC,Jan 2025,`;
const education = `School Name,Start Date,End Date,Notes,Degree Name,Activities
Rochester Institute of Technology,2021,2025,,BS Computer Science,`;

describe("parseProfileExport", () => {
  it("reads name, headline, jobs (current first) and schools", () => {
    const r = parseProfileExport([
      { name: "Profile.csv", text: profile },
      { name: "Positions.csv", text: positions },
      { name: "Education.csv", text: education },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.full_name).toBe("Sam Lee");
    expect(r.profile.headline).toBe("CS student at RIT");
    expect(r.profile.work_history.map((w) => w.company?.name)).toEqual(["Acme", "Initech"]);
    expect(r.profile.work_history[1]!.start_date).toBe("2024-06-01");
    expect(r.profile.education_history[0]!.institute).toBe("Rochester Institute of Technology");
  });

  it("never keeps the address or birth date", () => {
    const r = parseProfileExport([{ name: "Profile.csv", text: profile }]);
    expect(JSON.stringify(r)).not.toContain("Main St");
    expect(JSON.stringify(r)).not.toContain("2004");
  });

  it("recognizes files by their columns, and says when they aren't LinkedIn's", () => {
    expect(parseProfileExport([{ name: "renamed.csv", text: positions }]).ok).toBe(true);
    expect(parseProfileExport([{ name: "x.csv", text: "a,b\n1,2" }])).toEqual({
      ok: false,
      error: "These don't look like LinkedIn's Profile.csv, Positions.csv or Education.csv.",
    });
  });
});

describe("exportDate", () => {
  it("reads LinkedIn's month-year and year-only dates", () => {
    expect(exportDate("Jun 2024")).toBe("2024-06-01");
    expect(exportDate("2021")).toBe("2021-01-01");
    expect(exportDate("")).toBeNull();
  });
});
