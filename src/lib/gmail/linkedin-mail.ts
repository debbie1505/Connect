import type { Envelope } from "./parse";

// LinkedIn's notification emails, read from the envelope only (sender name and subject). Wording
// taken from real notifications, e.g. "Janielle accepted your invitation, explore their network"
// from "Janielle Rodriguez via LinkedIn". Anything else from LinkedIn is ignored.

export type LinkedInEvent = { kind: "accepted" | "message" | "invited" | "comment"; name: string };

const FROM_LINKEDIN = /(^|\.)linkedin\.com$/i;

/** "Salamata Bah via LinkedIn" → "Salamata Bah". Null for LinkedIn itself. */
function personName(fromName: string | null): string | null {
  const name = fromName?.replace(/\s+via\s+(linkedin|li\.?)\s*\.?$/i, "").replace(/\s*\.$/, "").trim();
  return name && !/^linkedin\b/i.test(name) ? name : null;
}

/** The full name, preferring the sender's display name when it starts with the subject's first name. */
function fullName(fromSubject: string, sender: string | null): string {
  const s = fromSubject.trim();
  return sender && sender.toLowerCase().startsWith(s.toLowerCase()) ? sender : s;
}

export function linkedInEvent(e: Envelope): LinkedInEvent | null {
  if (e.sent || !e.from || !e.subject) return null;
  const domain = e.from.split("@")[1] ?? "";
  if (!FROM_LINKEDIN.test(domain)) return null;
  const subject = e.subject.trim();
  const sender = personName(e.fromName);
  let m: RegExpMatchArray | null;

  if ((m = subject.match(/^(.{2,80}?) (?:has )?accepted your invitation/i))) return { kind: "accepted", name: fullName(m[1]!, sender) };
  if ((m = subject.match(/^(.{2,80}?) (?:just messaged you|sent you a (?:new )?message)/i))) return { kind: "message", name: fullName(m[1]!, sender) };
  if ((m = subject.match(/^(.{2,80}?) (?:replied to|mentioned you in) (?:your|a) comment/i))) return { kind: "comment", name: fullName(m[1]!, sender) };
  if (/^i want to connect$|wants to connect|^invitation to connect/i.test(subject) && sender) return { kind: "invited", name: sender };
  return null;
}

/** For matching names: lowercase, no accents or punctuation, single spaces. */
export function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
