"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { autofillAbout, autofillAboutFromExport } from "./about";
import { writeJson, writeText } from "./claude";
import { EXTRA_MAX } from "./config";
import { aiUsesLeft, loadCandidates, loadMe, loadPerson, OUT_OF_USES, recordUse } from "./data";
import {
  acceptPicks,
  BRIEF_SYSTEM,
  briefPrompt,
  buildCandidates,
  DRAFT_SYSTEM,
  draftPrompt,
  finishDraft,
  RANK_SYSTEM,
  rankPrompt,
  type AskContext,
  type JobChangeContext,
  type Purpose,
} from "./prompts";

// Server actions are public endpoints: every input is re-validated here, and every read goes
// through RLS, so a user can only ever send their own data to Claude.

export type AiState =
  | { status: "idle" }
  /** purpose: what the draft was for, so the panel can mark the right thing sent. */
  | { status: "ok"; text: string; remaining: number; at: number; purpose?: string }
  | { status: "error"; message: string; remaining?: number; at: number };

const fail = (message: string, remaining?: number): AiState => ({ status: "error", message, remaining, at: Date.now() });

// ─── Draft a message ─────────────────────────────────────────────────────────

const DraftInput = z.object({
  subject: z.enum(["contact", "target"]),
  id: z.uuid(),
  purpose: z.string().regex(/^(check_in|note|(ask|thanks|congrats|welcome|chat):[0-9a-f-]{36})$/),
  extra: z.string().max(EXTRA_MAX).optional().default(""),
});

export async function draftMessage(_prev: AiState, formData: FormData): Promise<AiState> {
  const parsed = DraftInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Pick what the message is for, then try again.");
  const { subject, id, purpose: rawPurpose, extra } = parsed.data;

  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const left = await aiUsesLeft(supabase, today);
  if (left <= 0) return fail(OUT_OF_USES, 0);

  const me = await loadMe(supabase);
  let prompt: string;
  let purpose: Purpose;

  if (subject === "target") {
    if (rawPurpose !== "note") return fail("That kind of message isn't available here.", left);
    const { data: t } = await supabase.from("targets").select("full_name, role, company, why").eq("id", id).maybeSingle();
    if (!t) return fail("Couldn't find that person. They may have been removed.", left);
    purpose = { kind: "note" };
    prompt = draftPrompt({ me, purpose, target: t, extra, today });
  } else {
    const person = await loadPerson(supabase, id, timeZone);
    if (!person) return fail("Couldn't find that contact. They may have been deleted.", left);
    if (rawPurpose === "check_in") {
      purpose = { kind: "check_in" };
    } else if (rawPurpose === "note") {
      return fail("That kind of message isn't available here.", left);
    } else if (rawPurpose.startsWith("welcome:") || rawPurpose.startsWith("chat:")) {
      const [kind, targetId] = rawPurpose.split(":") as ["welcome" | "chat", string];
      // The connection must be this contact's.
      const { data: t } = await supabase.from("targets").select("id").eq("id", targetId).eq("contact_id", id).maybeSingle();
      if (!t) return fail("Couldn't find that connection.", left);
      purpose = { kind };
    } else if (rawPurpose.startsWith("congrats:")) {
      const { data: change } = await supabase
        .from("job_changes")
        .select("old_company, old_role, new_company, new_role")
        .eq("id", rawPurpose.slice("congrats:".length))
        .eq("contact_id", id)
        .maybeSingle<JobChangeContext>();
      if (!change) return fail("Couldn't find that job change.", left);
      purpose = { kind: "congrats", change };
    } else {
      const [kind, askId] = rawPurpose.split(":") as ["ask" | "thanks", string];
      // contact_id check: the ask must belong to this contact, not just to this user.
      const { data: ask } = await supabase
        .from("asks")
        .select("kind, title, status, follow_ups")
        .eq("id", askId)
        .eq("contact_id", id)
        .maybeSingle<AskContext>();
      if (!ask) return fail("Couldn't find that ask. It may have been closed or deleted.", left);
      purpose = { kind, ask };
    }
    prompt = draftPrompt({ me, purpose, person, extra, today });
  }

  const result = await writeText({ system: DRAFT_SYSTEM, prompt, effort: "low", maxTokens: 2000 });
  if (!result.ok) return fail(result.message, left);
  const remaining = await recordUse(supabase, today);
  return { status: "ok", text: finishDraft(result.value, purpose), remaining, at: Date.now(), purpose: rawPurpose };
}

// ─── Brief before a call ─────────────────────────────────────────────────────

export async function writeBrief(_prev: AiState, formData: FormData): Promise<AiState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return fail("Couldn't find that contact.");

  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const left = await aiUsesLeft(supabase, today);
  if (left <= 0) return fail(OUT_OF_USES, 0);

  const [me, person, { data: asks }] = await Promise.all([
    loadMe(supabase),
    loadPerson(supabase, id.data, timeZone, 25),
    supabase
      .from("asks")
      .select("kind, title, status, follow_ups")
      .eq("contact_id", id.data)
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<AskContext[]>(),
  ]);
  if (!person) return fail("Couldn't find that contact. They may have been deleted.", left);

  const result = await writeText({ system: BRIEF_SYSTEM, prompt: briefPrompt({ me, person, asks: asks ?? [], today }), effort: "low", maxTokens: 2000 });
  if (!result.ok) return fail(result.message, left);

  const brief = result.value.slice(0, 2000);
  const { error } = await supabase.from("contacts").update({ brief, brief_at: new Date().toISOString() }).eq("id", id.data);
  if (error) console.error("[ai] couldn't save brief", error.message);
  const remaining = await recordUse(supabase, today);
  refresh();
  return { status: "ok", text: brief, remaining, at: Date.now() };
}

// ─── Where to start ──────────────────────────────────────────────────────────

const Picks = z.object({
  picks: z.array(z.object({ id: z.string(), action: z.string(), reason: z.string() })),
});

export async function suggestNext(): Promise<AiState> {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const left = await aiUsesLeft(supabase, today);
  if (left <= 0) return fail(OUT_OF_USES, 0);

  const input = await loadCandidates(supabase, today, timeZone);
  const candidates = buildCandidates(input, today);
  if (!candidates.length) {
    return fail("Nothing to choose from yet. Add contacts, asks or people to reach, and try again.", left);
  }

  const me = await loadMe(supabase);
  const result = await writeJson(Picks, { system: RANK_SYSTEM, prompt: rankPrompt({ me, candidates }), effort: "medium", maxTokens: 4000 });
  if (!result.ok) return fail(result.message, left);

  const suggestions = acceptPicks(result.value.picks, candidates);
  const { data: auth } = await supabase.auth.getClaims();
  if (auth?.claims.sub) {
    const { error } = await supabase.from("profiles").update({ suggestions, suggestions_day: today }).eq("id", auth.claims.sub);
    if (error) console.error("[ai] couldn't save suggestions", error.message);
  }
  const remaining = await recordUse(supabase, today);
  refresh();
  return { status: "ok", text: `${suggestions.length}`, remaining, at: Date.now() };
}

// ─── About you (Settings) ────────────────────────────────────────────────────

const AboutInput = z.object({
  headline: z.string().trim().max(120, "Keep your headline under 120 characters."),
  blurb: z.string().trim().max(600, "Keep this under 600 characters."),
});

/** What drafts say about the user. Empty fields are saved as empty (null). */
export async function saveAboutYou(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = AboutInput.safeParse({ headline: formData.get("headline") ?? "", blurb: formData.get("blurb") ?? "" });
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return failed();
  const { error } = await supabase
    .from("profiles")
    .update({ headline: parsed.data.headline || null, blurb: parsed.data.blurb || null })
    .eq("id", auth.claims.sub);
  if (error) return failed();
  refresh();
  return done("Saved. Drafts will use this.");
}

/** Settings: "Fill in from LinkedIn". Rewrites headline and blurb from the user's profile. */
export async function fillAboutFromProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const url = formData.get("linkedin_url");
  const result = await autofillAbout(typeof url === "string" ? url : "");
  if (!result.ok) return failed(result.message);
  refresh();
  return done("Filled in from your profile. Check it and edit anything.");
}

const MAX_PROFILE_FILE = 1024 * 1024;

/** Settings and setup: "Upload from your LinkedIn download". Rewrites headline and blurb. */
export async function fillAboutFromExport(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return failed("Choose Profile.csv, Positions.csv or Education.csv.");
  if (files.length > 4) return failed("Choose up to 4 files.");
  if (files.some((f) => f.size > MAX_PROFILE_FILE)) return failed("Those files are bigger than LinkedIn's. Check you picked the right ones.");
  const read = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })));
  const result = await autofillAboutFromExport(read);
  if (!result.ok) return failed(result.message);
  refresh();
  return done("Filled in from your LinkedIn download. Check it and edit anything.");
}
