import { describe, expect, it } from "vitest";
import { linkedInEvent, nameKey } from "./linkedin-mail";
import type { Envelope } from "./parse";

const env = (fromName: string | null, subject: string, from = "invitations@linkedin.com"): Envelope => ({
  id: "m",
  key: "m",
  at: "2026-12-05T00:00:00.000Z",
  sent: false,
  from,
  fromName,
  recipients: [],
  subject,
});

describe("linkedInEvent (real subject lines)", () => {
  it("accepted: full name from the sender", () => {
    expect(linkedInEvent(env("Janielle Rodriguez .", "Janielle accepted your invitation, explore their network"))).toEqual({ kind: "accepted", name: "Janielle Rodriguez" });
    expect(linkedInEvent(env("Salamata Bah via LinkedIn", "Salamata accepted your invitation, explore their network"))).toEqual({ kind: "accepted", name: "Salamata Bah" });
  });
  it("messages", () => {
    expect(linkedInEvent(env("LinkedIn", "Rocio Alvarez Bibiloni sent you a message 3 days ago", "messages-noreply@linkedin.com"))).toEqual({ kind: "message", name: "Rocio Alvarez Bibiloni" });
    expect(linkedInEvent(env("Zainob Adeyemi via LinkedIn", "Zainob just messaged you", "inmail-hit-reply@linkedin.com"))).toEqual({ kind: "message", name: "Zainob Adeyemi" });
  });
  it("comments", () => {
    expect(linkedInEvent(env("LinkedIn", "Tony Wang replied to your comment."))).toEqual({ kind: "comment", name: "Tony Wang" });
    expect(linkedInEvent(env("LinkedIn", "Sai Mounika P mentioned you in a comment."))).toEqual({ kind: "comment", name: "Sai Mounika P" });
  });
  it("invitations use the sender's name", () => {
    expect(linkedInEvent(env("David Olaiya", "I want to connect"))).toEqual({ kind: "invited", name: "David Olaiya" });
  });
  it("ignores LinkedIn's other emails and other senders", () => {
    for (const s of ["See hiring trends for Unlok", "Your profile is popular - 21 search appearances", "Morgan Dickens, Recruiter, is popular in your network", "24 new people visited your profile", "Taiwo, your posts got 73 impressions last week"]) {
      expect(linkedInEvent(env("LinkedIn", s))).toBeNull();
    }
    expect(linkedInEvent(env("Jane Doe", "Jane accepted your invitation", "jane@gmail.com"))).toBeNull();
  });
});

it("nameKey", () => expect(nameKey("  Rocío  Álvarez-Bibiloni ")).toBe("rocio alvarez bibiloni"));
