import "server-only";
import { z } from "zod";
import { ASK_KINDS, type AskKind, type AskStatus } from "@/lib/asks";
import { addDays, dayIn, type Day } from "@/lib/dates";
import { companyKey } from "@/lib/grow";
import type { createClient } from "@/lib/supabase/server";
import { AI_DAILY_LIMIT } from "./config";
import type { CandidateInput, Me, PersonContext } from "./prompts";

// Server-side reads for the AI actions and the pages that show AI features. Every read goes
// through RLS with the user's own session.

export type Supabase = Awaited<ReturnType<typeof createClient>>;

// ─── Allowance ───────────────────────────────────────────────────────────────

/** AI uses left today (0 to AI_DAILY_LIMIT). */
export async function aiUsesLeft(supabase: Supabase, today: Day): Promise<number> {
  const { data } = await supabase.from("ai_usage").select("uses").eq("day", today).maybeSingle();
  return Math.max(0, AI_DAILY_LIMIT - (data?.uses ?? 0));
}

/** Count one use, after Claude has answered: a failed call costs the user nothing. */
export async function recordUse(supabase: Supabase, today: Day): Promise<number> {
  const { data, error } = await supabase.rpc("record_ai_use", { p_day: today });
  if (error) console.error("[ai] couldn't record use", error.message);
  return Math.max(0, AI_DAILY_LIMIT - (typeof data === "number" ? data : AI_DAILY_LIMIT));
}

export const OUT_OF_USES = `You've used today's ${AI_DAILY_LIMIT} AI uses. They reset tomorrow.`;

// ─── Loading what the prompts need (and nothing more) ───────────────────────

export async function loadMe(supabase: Supabase): Promise<Me> {
  const { data } = await supabase.from("profiles").select("full_name, headline, blurb, goals").maybeSingle<Me>();
  return { full_name: data?.full_name ?? null, headline: data?.headline ?? null, blurb: data?.blurb ?? null, goals: data?.goals ?? [] };
}

export async function loadPerson(supabase: Supabase, id: string, timeZone: string, entries = 12): Promise<PersonContext | null> {
  const [{ data: c }, { data: timeline }] = await Promise.all([
    supabase.from("contacts").select("full_name, role, company, how_met, notes, tags").eq("id", id).maybeSingle(),
    supabase
      .from("interactions")
      .select("kind, summary, occurred_at")
      .eq("contact_id", id)
      .order("occurred_at", { ascending: false })
      .limit(entries),
  ]);
  if (!c) return null;
  return {
    ...c,
    tags: c.tags ?? [],
    timeline: (timeline ?? []).map((e) => ({ kind: e.kind, summary: e.summary, day: dayIn(timeZone, new Date(e.occurred_at)) })),
  };
}

/** Saved picks, as stored on the profile. Checked on read: it's JSON from the database. */
export const SavedSuggestions = z.array(z.object({ name: z.string(), href: z.string().startsWith("/"), action: z.string(), reason: z.string() }));

type AskRow = {
  contact_id: string;
  kind: AskKind;
  title: string;
  status: AskStatus;
  follow_ups: number;
  next_action_on: Day;
  deadline: Day | null;
  contact: { full_name: string; company: string | null } | null;
};
type ContactRow = { id: string; full_name: string; role: string | null; company: string | null; how_met: string | null; last_touch_at: string | null; next_touch_on: Day | null };

/** The shortlist the model ranks: open asks due within 2 days, due check-ins, people to reach, and people gone quiet. */
export async function loadCandidates(supabase: Supabase, today: Day, timeZone: string): Promise<CandidateInput> {
  const contactCols = "id, full_name, role, company, how_met, last_touch_at, next_touch_on";
  const quietBefore = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [{ data: asks }, { data: reconnect }, { data: targets }, { data: quiet }, { data: companies }] = await Promise.all([
    supabase
      .from("asks")
      .select("contact_id, kind, title, status, follow_ups, next_action_on, deadline, contact:contacts(full_name, company)")
      .is("closed_at", null)
      .lte("next_action_on", addDays(today, 2))
      .order("next_action_on")
      .limit(10)
      .returns<AskRow[]>(),
    supabase.from("contacts").select(contactCols).lte("next_touch_on", today).order("next_touch_on").limit(8).returns<ContactRow[]>(),
    supabase.from("targets").select("id, full_name, role, company, why").eq("status", "queued").order("created_at").limit(10),
    supabase
      .from("contacts")
      .select(contactCols)
      .is("cadence_days", null)
      .lt("last_touch_at", quietBefore)
      .order("last_touch_at", { ascending: false })
      .limit(6)
      .returns<ContactRow[]>(),
    supabase.from("contacts").select("company").not("company", "is", null).limit(5000),
  ]);

  const atCompany = new Map<string, number>();
  for (const c of companies ?? []) {
    const key = companyKey(c.company);
    if (key) atCompany.set(key, (atCompany.get(key) ?? 0) + 1);
  }
  const dayOf = (iso: string | null) => (iso ? dayIn(timeZone, new Date(iso)) : null);

  return {
    asks: (asks ?? [])
      .filter((a) => ASK_KINDS.includes(a.kind))
      .map((a) => ({ ...a, name: a.contact?.full_name ?? "Unknown", company: a.contact?.company ?? null })),
    reconnect: (reconnect ?? []).map((c) => ({ ...c, name: c.full_name, next_touch_on: c.next_touch_on!, last_touch_day: dayOf(c.last_touch_at) })),
    targets: (targets ?? []).map((t) => ({ ...t, name: t.full_name, introducers: atCompany.get(companyKey(t.company) ?? "") ?? 0 })),
    quiet: (quiet ?? []).map((c) => ({ ...c, name: c.full_name, last_touch_day: dayOf(c.last_touch_at)! })),
  };
}
