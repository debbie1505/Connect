import "server-only";
import { FIRST_WAIT_DAYS } from "@/lib/asks";
import { addDays, dayIn, isValidTimeZone } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessToken, gmailClient, GoogleAuthError, HistoryExpired, RateLimited } from "./google";
import { linkedInEvent, nameKey } from "./linkedin-mail";
import { envelope, type Envelope } from "./parse";

// Reads new Gmail envelopes and logs them on contacts' timelines (matched by email address):
// - you emailed a contact: logged, counted toward the goal, and a planned ask moves to "asked";
// - a contact emailed you: logged, and an open ask is flagged "they replied" and put on Today.
// Each email is logged once per contact (source_key, from its Message-ID), so overlapping syncs, and
// the same email in two connected accounts, are harmless.

const FIRST_SYNC_DAYS = 30;
const RESYNC_DAYS = 7;
const MAX_MESSAGES = 400; // sent mail: half of this; Primary and Social: 150 each
/** One sync per account at a time: a sync claims the account for this long. */
const CLAIM_MS = 3 * 60_000;
/** Gmail accounts one user can connect (e.g. personal, school, work). */
export const MAX_GMAIL_ACCOUNTS = 5;

export type SyncResult = { ok: true; logged: number; replies: number; busy?: boolean } | { ok: false; message: string };

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Syncs the user's Gmail accounts (or just one, by id), one after another. Each failure is saved on
 * its own account; the result fails only when no account could be read.
 */
export async function syncGmail(userId: string, accountId?: string): Promise<SyncResult> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "Gmail isn't set up on this server." };
  let q = admin.from("google_accounts").select("id").eq("user_id", userId).order("connected_at");
  if (accountId) q = q.eq("id", accountId);
  const { data: accounts } = await q;
  if (!accounts?.length) return { ok: false, message: "Gmail isn't connected." };

  const total = { logged: 0, replies: 0 };
  let busy = 0;
  const errors: string[] = [];
  for (const { id } of accounts) {
    const r = await syncAccount(admin, userId, id);
    if (!r.ok) errors.push(r.message);
    else if (r.busy) busy++;
    else {
      total.logged += r.logged;
      total.replies += r.replies;
    }
  }
  if (errors.length === accounts.length) return { ok: false, message: errors[0]! };
  return { ok: true, ...total, busy: busy === accounts.length };
}

async function syncAccount(admin: Admin, userId: string, accountId: string): Promise<SyncResult> {
  // Claim it: the update only matches when no other sync of this account started in the last few minutes.
  const { data: acct } = await admin
    .from("google_accounts")
    .update({ sync_started_at: new Date().toISOString() })
    .eq("id", accountId)
    .eq("user_id", userId)
    .or(`sync_started_at.is.null,sync_started_at.lt.${new Date(Date.now() - CLAIM_MS).toISOString()}`)
    .select("email, refresh_token, history_id")
    .maybeSingle();
  if (!acct) return { ok: true, logged: 0, replies: 0, busy: true }; // another sync is already running

  try {
    const gmail = gmailClient(await accessToken(acct.refresh_token));
    const { messages, cursor } = await newMessages(gmail, acct.history_id, acct.email);
    const result = await logMessages(admin, userId, messages);
    await admin
      .from("google_accounts")
      .update({ history_id: cursor, synced_at: new Date().toISOString(), last_error: null, sync_started_at: null })
      .eq("id", accountId);
    return { ok: true, ...result };
  } catch (e) {
    const message =
      e instanceof GoogleAuthError
        ? e.message
        : e instanceof RateLimited
          ? "Gmail asked Conexus to slow down. It'll pick up where it left off in a few minutes."
          : "Couldn't reach Gmail. It'll try again soon.";
    if (!(e instanceof GoogleAuthError)) console.error("[gmail] sync failed", e instanceof Error ? e.message : e);
    await admin.from("google_accounts").update({ last_error: message, synced_at: new Date().toISOString(), sync_started_at: null }).eq("id", accountId);
    return { ok: false, message };
  }
}

type Gmail = ReturnType<typeof gmailClient>;

async function fetchEnvelopes(gmail: Gmail, ids: string[], self: string): Promise<Envelope[]> {
  const out: Envelope[] = [];
  // 5 at a time with a short pause: about 20 requests a second, well under Gmail's per-user limit.
  for (let i = 0; i < ids.length; i += 5) {
    if (i) await new Promise((r) => setTimeout(r, 250));
    const batch = await Promise.all(
      ids.slice(i, i + 5).map((id) =>
        gmail.message(id).catch((e) => {
          if (e instanceof RateLimited || e instanceof GoogleAuthError) throw e;
          return null;
        }),
      ),
    );
    for (const m of batch) {
      const e = m && envelope(m, self);
      if (e) out.push(e);
    }
  }
  return out;
}

/** Since the last sync (Gmail history), or the last N days on the first sync or after a long gap. */
async function newMessages(gmail: Gmail, historyId: string | null, self: string): Promise<{ messages: Envelope[]; cursor: string }> {
  if (historyId) {
    try {
      const ids = new Set<string>();
      let cursor = historyId;
      let page: string | undefined;
      do {
        const h = await gmail.history(historyId, page);
        for (const item of h.history ?? []) for (const a of item.messagesAdded ?? []) ids.add(a.message.id);
        if (h.historyId) cursor = h.historyId;
        page = h.nextPageToken;
      } while (page && ids.size < MAX_MESSAGES);
      return { messages: await fetchEnvelopes(gmail, [...ids].slice(0, MAX_MESSAGES), self), cursor };
    } catch (e) {
      if (!(e instanceof HistoryExpired)) throw e;
      return backfill(gmail, RESYNC_DAYS, self);
    }
  }
  return backfill(gmail, FIRST_SYNC_DAYS, self);
}

/**
 * Sent mail, the Primary inbox and the Social tab (where LinkedIn's notifications land). Promotions
 * and Updates never involve contacts, and skipping them keeps the first sync small.
 */
async function backfill(gmail: Gmail, days: number, self: string) {
  // The cursor comes first, so nothing that arrives during the backfill is missed next time.
  const { historyId: cursor } = await gmail.profile();
  const sent = await backfillLabel(gmail, ["SENT"], days, self, MAX_MESSAGES / 2);
  const inbox = await backfillLabel(gmail, ["INBOX", "CATEGORY_PERSONAL"], days, self, 150);
  const social = await backfillLabel(gmail, ["CATEGORY_SOCIAL"], days, self, 150);
  return { messages: [...sent, ...inbox, ...social], cursor };
}

async function backfillLabel(gmail: Gmail, labelIds: string[], days: number, self: string, max: number): Promise<Envelope[]> {
  const since = Date.now() - days * 86_400_000;
  const messages: Envelope[] = [];
  let page: string | undefined;
  let seen = 0;
  do {
    const list = await gmail.list(labelIds, page);
    const ids = (list.messages ?? []).map((m) => m.id);
    seen += ids.length;
    const envs = await fetchEnvelopes(gmail, ids, self);
    const recent = envs.filter((e) => Date.parse(e.at) >= since);
    messages.push(...recent);
    // Newest first: once a whole page is older than the window, stop.
    if (envs.length && recent.length === 0) break;
    page = list.nextPageToken;
  } while (page && seen < max);
  return messages;
}

async function logMessages(admin: Admin, userId: string, messages: Envelope[]): Promise<{ logged: number; replies: number }> {
  if (!messages.length) return { logged: 0, replies: 0 };
  const [{ data: contacts }, { data: profile }] = await Promise.all([
    admin.from("contacts").select("id, email").eq("user_id", userId).not("email", "is", null).limit(20000),
    admin.from("profiles").select("time_zone").eq("id", userId).maybeSingle(),
  ]);
  const tz = isValidTimeZone(profile?.time_zone) ? profile.time_zone : "UTC";
  const fromLinkedIn = await logLinkedInMail(admin, userId, messages, dayIn(tz, new Date()));

  const byEmail = new Map<string, string>();
  for (const c of contacts ?? []) if (c.email) byEmail.set(c.email.trim().toLowerCase(), c.id);
  if (!byEmail.size) return fromLinkedIn;

  const rows = [];
  const meta = new Map<string, { e: Envelope; contactId: string }>();
  for (const e of messages) {
    const people = e.sent ? e.recipients : e.from ? [e.from] : [];
    for (const contactId of new Set(people.map((a) => byEmail.get(a)).filter((id): id is string => !!id))) {
      const source_key = `gmail:${e.key}:${contactId}`;
      meta.set(source_key, { e, contactId });
      rows.push({
        user_id: userId,
        contact_id: contactId,
        kind: "email" as const,
        summary: e.sent ? (e.subject ? `Emailed: ${e.subject}` : "Emailed") : e.subject ? `They emailed you: ${e.subject}` : "They emailed you",
        occurred_at: e.at,
        source_key,
      });
    }
  }
  if (!rows.length) return fromLinkedIn;

  const added: { e: Envelope; contactId: string }[] = [];
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await admin
      .from("interactions")
      .upsert(rows.slice(i, i + 500), { onConflict: "user_id,source_key", ignoreDuplicates: true })
      .select("source_key");
    if (error) throw new Error(`log: ${error.message}`);
    for (const r of data ?? []) if (r.source_key && meta.has(r.source_key)) added.push(meta.get(r.source_key)!);
  }

  const today = dayIn(tz, new Date());
  // One message toward the goal per new email you sent (on the day you sent it).
  const sentOnce = new Map<string, Envelope>();
  for (const a of added) if (a.e.sent) sentOnce.set(a.e.id, a.e);
  for (const e of sentOnce.values()) await admin.rpc("bump_messages_for", { p_user: userId, p_day: dayIn(tz, new Date(e.at)) });

  let replies = fromLinkedIn.replies;
  for (const { e, contactId } of added) {
    if (e.sent) {
      // You emailed them after planning an ask: it's been asked. The follow-up clock starts now.
      await admin
        .from("asks")
        .update({ status: "asked", next_action_on: addDays(today, FIRST_WAIT_DAYS) })
        .eq("user_id", userId)
        .eq("contact_id", contactId)
        .eq("status", "planned")
        .is("closed_at", null)
        .lt("created_at", e.at);
    } else {
      replies += await flagReply(admin, userId, contactId, e.at, today);
    }
  }
  return { logged: added.length + fromLinkedIn.logged, replies };
}

/** They wrote back on an open ask: stop the follow-up reminders, ask the user how it went. */
async function flagReply(admin: Admin, userId: string, contactId: string, at: string, today: string): Promise<number> {
  const { data } = await admin
    .from("asks")
    .update({ replied_at: at, next_action_on: today })
    .eq("user_id", userId)
    .eq("contact_id", contactId)
    .in("status", ["asked", "following_up"])
    .is("closed_at", null)
    .is("replied_at", null)
    .lt("updated_at", at)
    .select("id");
  return data?.length ?? 0;
}

/**
 * LinkedIn's notification emails, matched to people by name (only when exactly one person on the
 * user's lists has it):
 * - accepted your invitation: a To reach person becomes a contact (as "They accepted" on Grow);
 * - messaged you: logged on the contact, and flags an open ask as replied;
 * - replied to or mentioned you in a comment: logged on the contact.
 */
async function logLinkedInMail(admin: Admin, userId: string, messages: Envelope[], today: string): Promise<{ logged: number; replies: number }> {
  const events = messages.flatMap((e) => {
    const ev = linkedInEvent(e);
    return ev && ev.kind !== "invited" ? [{ e, ev }] : [];
  });
  if (!events.length) return { logged: 0, replies: 0 };

  const [{ data: contacts }, { data: targets }] = await Promise.all([
    admin.from("contacts").select("id, full_name").eq("user_id", userId).limit(20000),
    admin
      .from("targets")
      .select("id, full_name, company, role, linkedin_url, company_domain, why")
      .eq("user_id", userId)
      .in("status", ["queued", "requested"])
      .limit(5000),
  ]);
  const only = <T extends { full_name: string }>(rows: T[] | null, name: string): T | null => {
    const hits = (rows ?? []).filter((r) => nameKey(r.full_name) === nameKey(name));
    return hits.length === 1 ? hits[0]! : null;
  };

  let logged = 0;
  let replies = 0;
  // Oldest first, so an acceptance creates the contact before their first message is logged.
  for (const { e, ev } of events.sort((a, b) => a.e.at.localeCompare(b.e.at))) {
    let contactId = only(contacts, ev.name)?.id ?? null;
    if (ev.kind === "accepted") {
      const target = only(targets, ev.name);
      if (target) {
        // Already a contact (e.g. imported): link the target to them instead of adding a duplicate.
        if (contactId)
          await admin.from("targets").update({ status: "connected", contact_id: contactId, connected_on: today }).eq("id", target.id).eq("user_id", userId);
        else {
          contactId = await connectTarget(admin, userId, target, today);
          // New contact: later notifications in this same sync (their first message) can match them.
          if (contactId) (contacts ?? []).push({ id: contactId, full_name: target.full_name });
        }
      }
    }
    if (!contactId) continue;
    const summary =
      ev.kind === "accepted" ? "Accepted my LinkedIn invitation" : ev.kind === "message" ? "Messaged me on LinkedIn" : (e.subject ?? "LinkedIn comment").replace(/\.$/, "");
    const { data } = await admin
      .from("interactions")
      .upsert(
        { user_id: userId, contact_id: contactId, kind: ev.kind === "accepted" ? "connection_request" : ev.kind, summary, occurred_at: e.at, source_key: `gmail-li:${e.key}` },
        { onConflict: "user_id,source_key", ignoreDuplicates: true },
      )
      .select("id");
    if (!data?.length) continue; // already logged on an earlier sync
    logged++;
    if (ev.kind === "message") replies += await flagReply(admin, userId, contactId, e.at, today);
  }
  return { logged, replies };
}

type TargetFields = { id: string; full_name: string; company: string | null; role: string | null; linkedin_url: string | null; company_domain: string | null; why: string | null };

/** Same as "They accepted" on Grow: save them as a contact and mark the target connected. */
async function connectTarget(admin: Admin, userId: string, t: TargetFields, today: string): Promise<string | null> {
  const { data: created, error } = await admin
    .from("contacts")
    .insert({
      user_id: userId,
      full_name: t.full_name,
      company: t.company,
      role: t.role,
      linkedin_url: t.linkedin_url,
      company_domain: t.company_domain,
      how_met: t.why ? `Reached out: ${t.why}`.slice(0, 500) : "Reached out from Grow",
      cadence_days: 60,
    })
    .select("id")
    .single();
  let contactId = created?.id ?? null;
  if (error?.code === "23505" && t.linkedin_url) {
    const { data: existing } = await admin.from("contacts").select("id").eq("user_id", userId).eq("linkedin_url", t.linkedin_url).maybeSingle();
    contactId = existing?.id ?? null;
  }
  if (!contactId) return null;
  await admin.from("targets").update({ status: "connected", contact_id: contactId, connected_on: today }).eq("id", t.id).eq("user_id", userId);
  return contactId;
}

/** The hourly run: every account not synced in the last 50 minutes, oldest first, within a time budget. */
export async function syncAll(budgetMs = 240_000): Promise<{ synced: number; failed: number }> {
  const admin = createAdminClient();
  if (!admin) return { synced: 0, failed: 0 };
  const cutoff = new Date(Date.now() - 50 * 60_000).toISOString();
  const { data } = await admin
    .from("google_accounts")
    .select("id, user_id")
    .or(`synced_at.is.null,synced_at.lt.${cutoff}`)
    .order("synced_at", { ascending: true, nullsFirst: true })
    .limit(200);
  const start = Date.now();
  let synced = 0;
  let failed = 0;
  for (const { id, user_id } of data ?? []) {
    if (Date.now() - start > budgetMs) break;
    const r = await syncAccount(admin, user_id, id);
    if (r.ok) synced++;
    else failed++;
  }
  return { synced, failed };
}
