import { describe, expect, it } from "vitest";
import { quickAddSchema } from "./schemas";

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
