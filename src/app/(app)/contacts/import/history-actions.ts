"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { normalizeLinkedInUrl } from "@/lib/linkedin";
import { historyKey, historySummary, type HistoryEvent } from "@/lib/linkedin-history";
import { createClient } from "@/lib/supabase/server";

// The browser reads messages.csv and Invitations.csv and sends only who and when (never message
// text). Everything is re-validated here; RLS keeps every read and write to the user's own rows.

const Url = z.string().max(300).transform((u, ctx) => normalizeLinkedInUrl(u) ?? (ctx.addIssue({ code: "custom" }), z.NEVER));
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const At = z.iso.datetime({ offset: true });
const Event = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("messages"), url: Url, day: Day, at: At, sent: z.int().min(0).max(10_000), received: z.int().min(0).max(10_000), conversation: z.string().min(1).max(200) }),
  z.object({ kind: z.literal("invite"), url: Url, day: Day, at: At, direction: z.enum(["sent", "received"]) }),
]);
const Input = z.array(Event).min(1).max(20_000);

export type HistoryResult =
  | { ok: true; logged: number; people: number; notInConexus: number; requestsMarked: number }
  | { ok: false; message: string };

export async function importLinkedInHistory(events: unknown): Promise<HistoryResult> {
  const parsed = Input.safeParse(events);
  if (!parsed.success) return { ok: false, message: "Couldn't read those files. Choose messages.csv and Invitations.csv from your LinkedIn download." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return { ok: false, message: "Sign in again, then try once more." };

  const [{ data: contacts }, { data: targets }] = await Promise.all([
    supabase.from("contacts").select("id, linkedin_url").not("linkedin_url", "is", null),
    supabase.from("targets").select("id, linkedin_url").eq("status", "queued").not("linkedin_url", "is", null),
  ]);
  const contactBy = new Map<string, string>();
  for (const c of contacts ?? []) {
    const u = normalizeLinkedInUrl(c.linkedin_url);
    if (u) contactBy.set(u, c.id);
  }

  const rows = [];
  const people = new Set<string>();
  const strangers = new Set<string>();
  for (const e of parsed.data as HistoryEvent[]) {
    const contactId = contactBy.get(e.url);
    if (!contactId) {
      strangers.add(e.url);
      continue;
    }
    people.add(contactId);
    rows.push({
      contact_id: contactId,
      kind: e.kind === "invite" ? ("connection_request" as const) : ("message" as const),
      summary: historySummary(e),
      occurred_at: e.at,
      source_key: historyKey(e),
    });
  }

  // Already-imported entries are skipped by the (user_id, source_key) unique index.
  let logged = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await supabase
      .from("interactions")
      .upsert(rows.slice(i, i + 500), { onConflict: "user_id,source_key", ignoreDuplicates: true })
      .select("id");
    if (error) {
      console.error("[history] insert failed", error.message);
      return { ok: false, message: "Couldn't save your history. Try again." };
    }
    logged += data?.length ?? 0;
  }

  // People on your To reach list you already sent a request to on LinkedIn: mark it sent.
  const firstInvite = new Map<string, string>();
  for (const e of parsed.data as HistoryEvent[]) {
    if (e.kind === "invite" && e.direction === "sent" && (!firstInvite.has(e.url) || e.day < firstInvite.get(e.url)!)) firstInvite.set(e.url, e.day);
  }
  let requestsMarked = 0;
  for (const t of targets ?? []) {
    const day = firstInvite.get(normalizeLinkedInUrl(t.linkedin_url) ?? "");
    if (!day) continue;
    const { error } = await supabase.from("targets").update({ status: "requested", requested_on: day }).eq("id", t.id).eq("status", "queued");
    if (!error) requestsMarked++;
  }

  refresh();
  return { ok: true, logged, people: people.size, notInConexus: [...strangers].filter((u) => !contactBy.has(u)).length, requestsMarked };
}
