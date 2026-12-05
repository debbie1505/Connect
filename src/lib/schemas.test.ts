import { describe, expect, it } from "vitest";
import { contactSchema, quickAddSchema, sanitizeSearch, targetSchema } from "./schemas";

/** Build FormData the way a browser would from the Quick add form. */
function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return Object.fromEntries(fd);
}

describe("quickAddSchema", () => {
  it("accepts a name only, with the hidden ask detail field absent (regression)", () => {
    // No ask picked → the "What exactly?" input isn't rendered, so ask_detail isn't sent at all.
    const r = quickAddSchema.safeParse(
      form({ full_name: "Bradden", company: "", role: "", how_met: "", cadence_days: "60", ask_kind: "" }),
    );
    expect(r.success).toBe(true);
    expect(r.data).toEqual({
      full_name: "Bradden",
      company: null,
      role: null,
      how_met: null,
      cadence_days: 60,
      ask_kind: null,
      ask_detail: null,
      ask_deadline: null,
    });
  });

  it("keeps an ask and its detail", () => {
    const r = quickAddSchema.safeParse(
      form({ full_name: "Ana", company: "Stripe", cadence_days: "", ask_kind: "referral", ask_detail: " SWE intern " }),
    );
    expect(r.data).toMatchObject({ company: "Stripe", cadence_days: null, ask_kind: "referral", ask_detail: "SWE intern" });
  });

  it("requires a name, with a readable message", () => {
    const missing = quickAddSchema.safeParse(form({}));
    expect(missing.error?.issues[0]?.message).toBe("Enter a name.");
    const blank = quickAddSchema.safeParse(form({ full_name: "   " }));
    expect(blank.error?.issues[0]?.message).toBe("Enter a name.");
  });

  it("rejects values the form can't produce", () => {
    expect(quickAddSchema.safeParse(form({ full_name: "A", cadence_days: "7" })).success).toBe(false);
    expect(quickAddSchema.safeParse(form({ full_name: "A", ask_kind: "bribe" })).success).toBe(false);
  });
});

describe("contactSchema", () => {
  const base = { full_name: "Jane Doe" };

  it("normalizes LinkedIn links and tags", () => {
    const r = contactSchema.parse({ ...base, linkedin_url: "linkedin.com/in/JaneDoe/", tags: "Mentor, stripe ,mentor," });
    expect(r.linkedin_url).toBe("https://www.linkedin.com/in/janedoe");
    expect(r.tags).toEqual(["mentor", "stripe"]);
  });

  it("rejects a non-LinkedIn profile link and a bad email", () => {
    expect(contactSchema.safeParse({ ...base, linkedin_url: "https://evil.com/in/x" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
  });

  it("treats blank optional fields as empty", () => {
    expect(contactSchema.parse({ ...base, email: " ", linkedin_url: "", cadence_days: "" })).toMatchObject({
      email: null,
      linkedin_url: null,
      cadence_days: null,
      tags: [],
    });
  });
});

describe("sanitizeSearch", () => {
  it("strips PostgREST filter syntax and wildcards", () => {
    expect(sanitizeSearch("acme),full_name.eq.(x")).toBe("acme full name.eq. x");
    expect(sanitizeSearch("100%_off")).toBe("100 off");
    expect(sanitizeSearch(undefined)).toBe("");
  });
});

describe("targetSchema", () => {
  it("accepts a name with optional fields missing", () => {
    expect(targetSchema.parse({ full_name: " Ana Silva " })).toEqual({
      full_name: "Ana Silva",
      company: null,
      role: null,
      linkedin_url: null,
      why: null,
      company_domain: null,
    });
  });
  it("normalizes the company website and rejects a bad one", () => {
    expect(targetSchema.parse({ full_name: "Ana", company_domain: "https://www.Stripe.com" }).company_domain).toBe("stripe.com");
    expect(targetSchema.safeParse({ full_name: "Ana", company_domain: "not a site" }).success).toBe(false);
  });
  it("canonicalizes the LinkedIn link", () => {
    expect(targetSchema.parse({ full_name: "Ana", linkedin_url: "linkedin.com/in/Ana-Silva/" }).linkedin_url).toBe(
      "https://www.linkedin.com/in/ana-silva",
    );
  });
  it("rejects a non-profile link", () => {
    expect(targetSchema.safeParse({ full_name: "Ana", linkedin_url: "https://example.com" }).success).toBe(false);
  });
});
