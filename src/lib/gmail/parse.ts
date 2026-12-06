// Gmail message envelopes (gmail.metadata scope: headers and labels, never the body).

import { createHash } from "node:crypto";

export type GmailMessage = {
  id: string;
  labelIds?: string[];
  internalDate?: string;
  payload?: { headers?: { name: string; value: string }[] };
};

export type Envelope = {
  id: string;
  /**
   * The same in every inbox the email reached (from its Message-ID header), so an email in two of the
   * user's connected accounts is logged once. Gmail's own id when the header is missing.
   */
  key: string;
  at: string;
  /** The user sent it (Sent label, or from their own address). */
  sent: boolean;
  from: string | null;
  /** The sender's display name ("Salamata Bah via LinkedIn"), if any. */
  fromName: string | null;
  /** To and Cc, without the user's own address. */
  recipients: string[];
  subject: string | null;
};

const EMAIL = /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

/** Every address in a header like `"Lee, Sam" <sam@x.com>, priya@y.com`, lowercased and unique. */
export function addresses(header: string | undefined | null): string[] {
  return [...new Set((header ?? "").match(EMAIL)?.map((a) => a.toLowerCase()) ?? [])];
}

const SKIP_LABELS = new Set(["DRAFT", "SPAM", "TRASH", "CHAT"]);

/** Null for drafts, spam, trash, chats and anything without a date. */
export function envelope(m: GmailMessage, self: string): Envelope | null {
  if (!m.id || m.labelIds?.some((l) => SKIP_LABELS.has(l))) return null;
  const ms = Number(m.internalDate);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const header = (name: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value;
  const me = self.toLowerCase();
  const from = addresses(header("from"))[0] ?? null;
  const fromName = displayName(header("from"));
  const recipients = [...new Set([...addresses(header("to")), ...addresses(header("cc"))])].filter((a) => a !== me);
  const subject = header("subject")?.trim().slice(0, 200) || null;
  const messageId = header("message-id")?.trim().replace(/^<|>$/g, "").toLowerCase();
  const key = messageId ? `m${createHash("sha256").update(messageId).digest("hex").slice(0, 32)}` : m.id;
  return { id: m.id, key, at: new Date(ms).toISOString(), sent: !!m.labelIds?.includes("SENT") || from === me, from, fromName, recipients, subject };
}

/** `"Lee, Sam" <sam@x.com>` → "Lee, Sam". Null when there's only an address. */
export function displayName(header: string | undefined | null): string | null {
  const m = header?.match(/^\s*"?([^"<]*?)"?\s*<[^>]+>/);
  const name = m?.[1]?.trim();
  return name && !name.includes("@") ? name.slice(0, 200) : null;
}
