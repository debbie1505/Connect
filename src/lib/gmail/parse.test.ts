import { describe, expect, it } from "vitest";
import { addresses, envelope } from "./parse";

const msg = (labels: string[], h: Record<string, string>) => ({
  id: "m1",
  labelIds: labels,
  internalDate: String(Date.UTC(2026, 11, 5, 14)),
  payload: { headers: Object.entries(h).map(([name, value]) => ({ name, value })) },
});

describe("addresses", () => {
  it("reads quoted names with commas and dedupes", () => {
    expect(addresses(`"Lee, Sam" <Sam@X.com>, priya@y.co.uk, sam@x.com`)).toEqual(["sam@x.com", "priya@y.co.uk"]);
  });
  it("handles empty", () => expect(addresses(undefined)).toEqual([]));
});

describe("envelope", () => {
  it("sent mail: recipients without me", () => {
    expect(envelope(msg(["SENT"], { From: "Me <me@gmail.com>", To: "Priya <priya@stripe.com>", Cc: "me@gmail.com, bo@x.com", Subject: " Coffee? " }), "ME@gmail.com")).toEqual({
      id: "m1",
      at: "2026-12-05T14:00:00.000Z",
      sent: true,
      from: "me@gmail.com",
      fromName: "Me",
      recipients: ["priya@stripe.com", "bo@x.com"],
      subject: "Coffee?",
    });
  });
  it("received mail", () => {
    const e = envelope(msg(["INBOX"], { From: "priya@stripe.com", To: "me@gmail.com" }), "me@gmail.com");
    expect(e?.sent).toBe(false);
    expect(e?.from).toBe("priya@stripe.com");
    expect(e?.subject).toBeNull();
  });
  it("skips drafts, spam and undated", () => {
    expect(envelope(msg(["DRAFT"], { From: "me@gmail.com" }), "me@gmail.com")).toBeNull();
    expect(envelope(msg(["SPAM"], {}), "me@gmail.com")).toBeNull();
    expect(envelope({ id: "x", labelIds: [] }, "me@gmail.com")).toBeNull();
  });
});
