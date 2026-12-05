import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { normalizeLinkedInUrl, parseConnectedOn, parseLinkedInConnections } from "./linkedin";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, commas and newlines in fields, CRLF and a BOM", () => {
    const text = '﻿a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "line1\nline2"],
    ]);
  });

  it("keeps empty fields and a last line without a newline", () => {
    expect(parseCsv("a,,c\n1,2,")).toEqual([
      ["a", "", "c"],
      ["1", "2", ""],
    ]);
  });
});

describe("normalizeLinkedInUrl", () => {
  it.each([
    ["https://www.linkedin.com/in/jane-doe", "https://www.linkedin.com/in/jane-doe"],
    ["http://LinkedIn.com/in/Jane-Doe/?trk=abc", "https://www.linkedin.com/in/jane-doe"],
    ["linkedin.com/in/jane-doe/", "https://www.linkedin.com/in/jane-doe"],
    ["https://uk.linkedin.com/in/jane-doe", "https://www.linkedin.com/in/jane-doe"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeLinkedInUrl(input)).toBe(expected);
  });

  it.each(["", "https://evil.com/in/jane", "https://linkedin.com.evil.com/in/jane", "https://www.linkedin.com/company/acme", "javascript:alert(1)"])(
    "rejects %s",
    (input) => {
      expect(normalizeLinkedInUrl(input)).toBeNull();
    },
  );
});

describe("parseConnectedOn", () => {
  it("parses LinkedIn's date format", () => {
    expect(parseConnectedOn("05 Dec 2026")).toBe("2026-12-05");
    expect(parseConnectedOn("5 Sep 2024")).toBe("2024-09-05");
  });
  it("rejects junk and impossible dates", () => {
    expect(parseConnectedOn("31 Feb 2026")).toBeNull();
    expect(parseConnectedOn("yesterday")).toBeNull();
    expect(parseConnectedOn(undefined)).toBeNull();
  });
});

describe("parseLinkedInConnections", () => {
  const file = [
    "Notes:",
    '"When exporting your connection data, you may notice that some of the email addresses are missing."',
    "",
    "First Name,Last Name,URL,Email Address,Company,Position,Connected On",
    "Jane,Doe,https://www.linkedin.com/in/janedoe,jane@example.com,Stripe,Software Engineer,05 Dec 2026",
    'Sam,Lee,https://www.linkedin.com/in/samlee,,"Acme, Inc.",Recruiter,01 Nov 2025',
    "Jane,Doe,https://www.linkedin.com/in/JaneDoe/,,Stripe,Software Engineer,05 Dec 2026",
    ",,https://www.linkedin.com/in/nobody,,,,",
    "",
  ].join("\n");

  it("finds the header after LinkedIn's notes and maps columns by name", () => {
    const r = parseLinkedInConnections(file);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.connections).toEqual([
      {
        full_name: "Jane Doe",
        linkedin_url: "https://www.linkedin.com/in/janedoe",
        email: "jane@example.com",
        company: "Stripe",
        role: "Software Engineer",
        connected_on: "2026-12-05",
      },
      {
        full_name: "Sam Lee",
        linkedin_url: "https://www.linkedin.com/in/samlee",
        email: null,
        company: "Acme, Inc.",
        role: "Recruiter",
        connected_on: "2025-11-01",
      },
    ]);
    expect(r.skipped).toBe(2); // the duplicate Jane and the row with no name
  });

  it("explains when the file is the wrong one", () => {
    const r = parseLinkedInConnections("Name,Phone\nA,1");
    expect(r.ok).toBe(false);
  });
});
