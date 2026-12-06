import { parseCsv } from "./csv";
import { normalizeLinkedInUrl } from "./linkedin";

// LinkedIn history from the data download: messages.csv and Invitations.csv. Only who and when
// is kept; message text and invitation notes are never read past this file.

export type HistoryEvent =
  | { kind: "messages"; url: string; day: string; at: string; sent: number; received: number; conversation: string }
  | { kind: "invite"; url: string; day: string; at: string; direction: "sent" | "received" };

export type HistoryParse = { events: HistoryEvent[]; used: string[]; skipped: number };

function table(text: string) {
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim()));
  if (!rows.length) return null;
  return { header: rows[0]!.map((c) => c.trim().toLowerCase()), rows: rows.slice(1) };
}

/** "2026-11-22 18:57:22 UTC" → ISO. */
function messageTime(v: string | undefined): string | null {
  const m = v?.trim().match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(?: UTC)?$/);
  return m ? `${m[1]}T${m[2]}Z` : null;
}

/** "11/10/26, 8:38 PM" (month/day/year, local time) → ISO at that time read as UTC. */
export function inviteTime(v: string | undefined): string | null {
  const m = v?.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4}),?\s+(\d{1,2}):(\d{2})\s*([AP]M)$/i);
  if (!m) return null;
  const year = m[3]!.length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  let hour = Number(m[4]) % 12;
  if (m[6]!.toUpperCase() === "PM") hour += 12;
  const d = new Date(Date.UTC(year, Number(m[1]) - 1, Number(m[2]), hour, Number(m[5])));
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== Number(m[2]) ? null : d.toISOString();
}

/**
 * messages.csv: one event per person per conversation per day ("3 sent, 2 received"), so a long
 * thread doesn't flood their timeline. The user is whoever is in the most conversations (they're
 * in all of them). Rows without a sender profile (sponsored and company messages) are skipped.
 */
function readMessages(t: { header: string[]; rows: string[][] }): { events: HistoryEvent[]; skipped: number } {
  const col = (n: string) => t.header.indexOf(n);
  const [ci, si, ri, di] = [col("conversation id"), col("sender profile url"), col("recipient profile urls"), col("date")];
  const rows = t.rows
    .map((r) => ({
      conversation: r[ci]?.trim() ?? "",
      from: normalizeLinkedInUrl(r[si]),
      to: (r[ri] ?? "").split(/[,\s]+/).map(normalizeLinkedInUrl).filter((u): u is string => !!u),
      at: messageTime(r[di]),
    }))
    .filter((r) => r.conversation && r.at);
  const inConversations = new Map<string, Set<string>>();
  for (const r of rows) for (const u of [r.from, ...r.to]) if (u) (inConversations.get(u) ?? inConversations.set(u, new Set()).get(u)!).add(r.conversation);
  let self: string | null = null;
  for (const [u, set] of inConversations) if (!self || set.size > inConversations.get(self)!.size) self = u;
  // With one conversation everyone is "in all of them": we can't tell who the user is.
  const conversations = new Set(rows.map((r) => r.conversation)).size;
  if (!self || conversations < 2) return { events: [], skipped: t.rows.length };

  const groups = new Map<string, Extract<HistoryEvent, { kind: "messages" }>>();
  let skipped = t.rows.length - rows.length;
  for (const r of rows) {
    if (!r.from) {
      skipped++;
      continue;
    }
    const sent = r.from === self;
    const others = sent ? r.to.filter((u) => u !== self) : [r.from];
    for (const url of others) {
      const day = r.at!.slice(0, 10);
      const key = `${url}|${r.conversation}|${day}`;
      const g = groups.get(key) ?? { kind: "messages" as const, url, day, at: r.at!, sent: 0, received: 0, conversation: r.conversation };
      if (sent) g.sent++;
      else g.received++;
      if (r.at! > g.at) g.at = r.at!;
      groups.set(key, g);
    }
  }
  return { events: [...groups.values()], skipped };
}

function readInvitations(t: { header: string[]; rows: string[][] }): { events: HistoryEvent[]; skipped: number } {
  const col = (n: string) => t.header.indexOf(n);
  const [dir, at, inviter, invitee] = [col("direction"), col("sent at"), col("inviterprofileurl"), col("inviteeprofileurl")];
  const events: HistoryEvent[] = [];
  let skipped = 0;
  for (const r of t.rows) {
    const outgoing = r[dir]?.trim().toUpperCase() === "OUTGOING";
    const url = normalizeLinkedInUrl(outgoing ? r[invitee] : r[inviter]);
    const when = inviteTime(r[at]);
    if (!url || !when) {
      skipped++;
      continue;
    }
    events.push({ kind: "invite", url, day: when.slice(0, 10), at: when, direction: outgoing ? "sent" : "received" });
  }
  return { events, skipped };
}

/** Recognizes the files by their columns, not their names. */
export function parseLinkedInHistory(files: { name: string; text: string }[]): HistoryParse {
  const out: HistoryParse = { events: [], used: [], skipped: 0 };
  for (const f of files) {
    const t = table(f.text);
    if (!t) continue;
    const has = (...c: string[]) => c.every((x) => t.header.includes(x));
    const read = has("conversation id", "sender profile url", "recipient profile urls", "date")
      ? readMessages(t)
      : has("direction", "sent at", "inviterprofileurl", "inviteeprofileurl")
        ? readInvitations(t)
        : null;
    if (!read) continue;
    out.events.push(...read.events);
    out.skipped += read.skipped;
    out.used.push(f.name);
  }
  return out;
}

/** A stable key per event, so importing the same download twice adds nothing. */
export function historyKey(e: HistoryEvent): string {
  return e.kind === "messages" ? `li-msg:${e.conversation.slice(0, 80)}:${e.url.split("/in/")[1]}:${e.day}` : `li-inv:${e.direction}:${e.url.split("/in/")[1]}`;
}

export function historySummary(e: HistoryEvent): string {
  if (e.kind === "invite") return e.direction === "sent" ? "Sent a LinkedIn connection request" : "They sent you a LinkedIn connection request";
  const parts = [e.sent && `${e.sent} sent`, e.received && `${e.received} received`].filter(Boolean).join(", ");
  return `LinkedIn messages (${parts})`;
}
