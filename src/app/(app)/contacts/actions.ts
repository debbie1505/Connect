"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { detectJobChanges, type Known } from "@/lib/job-changes";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { ASK_KINDS, fitDeadline } from "@/lib/asks";
import { parseLinkedInConnections } from "@/lib/linkedin";
import { askSchema, contactSchema, interactionSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// Server actions are public endpoints: every one re-validates its input with Zod, and RLS makes
// sure a user can only ever read or change their own rows, whatever ids they send.

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** What the user typed, so the form can show it again after an error. */
  values?: Record<string, string>;
};

const raw = (formData: FormData) =>
  Object.fromEntries([...formData].filter(([k, v]) => !k.startsWith("$") && typeof v === "string")) as Record<string, string>;

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form.";

function duplicateLinkedIn(error: { code?: string; message?: string } | null) {
  return error?.code === "23505" && error.message?.includes("contacts_user_linkedin");
}

// ─── Contacts ─────────────────────────────────────────────────────────────────

export async function createContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = raw(formData);
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: firstIssue(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.from("contacts").insert(parsed.data).select("id").single();
  if (duplicateLinkedIn(error)) {
    return { status: "error", message: "You already have a contact with that LinkedIn profile.", values };
  }
  if (error || !data) return { status: "error", message: "Couldn't save that contact. Try again.", values };
  redirect(`/contacts/${data.id}`);
}

export async function updateContact(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = raw(formData);
  if (!z.uuid().safeParse(id).success) return { status: "error", message: "Unknown contact.", values };
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: firstIssue(parsed.error), values };

  const supabase = await createClient();
  const { data, error } = await supabase.from("contacts").update(parsed.data).eq("id", id).select("id").maybeSingle();
  if (duplicateLinkedIn(error)) {
    return { status: "error", message: "Another contact already has that LinkedIn profile.", values };
  }
  if (error || !data) return { status: "error", message: "Couldn't save your changes. Try again.", values };
  redirect(`/contacts/${id}`);
}

export async function deleteContact(formData: FormData): Promise<void> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  // Interactions and asks go with it (on delete cascade).
  await supabase.from("contacts").delete().eq("id", id.data);
  redirect("/contacts");
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

export async function logInteraction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = raw(formData);
  const parsed = interactionSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: firstIssue(parsed.error), values };
  const { occurred_on, ...rest } = parsed.data;

  const { today } = await userNow();
  if (occurred_on > today) return { status: "error", message: "Log things that already happened.", values };

  // Today's entries get the real time so they sort correctly; past days get midday.
  const occurred_at = occurred_on === today ? new Date().toISOString() : `${occurred_on}T12:00:00Z`;

  const supabase = await createClient();
  const { error } = await supabase.from("interactions").insert({ ...rest, occurred_at });
  if (error) return { status: "error", message: "Couldn't log that. Try again.", values };

  refresh();
  return { status: "success", message: "Logged." };
}

/** Deletes a timeline entry, with Undo (the entry is read first so it can be put back). */
export async function deleteInteraction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failed();
  const supabase = await createClient();
  const { data: entry } = await supabase
    .from("interactions")
    .select("contact_id, kind, summary, occurred_at")
    .eq("id", id.data)
    .maybeSingle();
  if (!entry) return failed("That entry was already deleted.");
  const { error } = await supabase.from("interactions").delete().eq("id", id.data);
  if (error) return failed("Couldn't delete that entry. Try again.");
  refresh();
  return done("Entry deleted.", {
    kind: "restore_interaction",
    contact_id: entry.contact_id,
    entry_kind: entry.kind,
    summary: entry.summary,
    occurred_at: entry.occurred_at,
  });
}

// ─── Asks ─────────────────────────────────────────────────────────────────────

export async function addAsk(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = raw(formData);
  const parsed = askSchema.safeParse(values);
  if (!parsed.success) return { status: "error", message: firstIssue(parsed.error), values };

  const supabase = await createClient();
  const { today } = await userNow();
  const next_action_on = fitDeadline(parsed.data.next_action_on, parsed.data.deadline, "planned", today);
  const { error } = await supabase.from("asks").insert({ ...parsed.data, next_action_on });
  if (error) return { status: "error", message: "Couldn't add that ask. Try again.", values };

  refresh();
  return { status: "success", message: "Ask added. It'll show on Today when it's due." };
}

// ─── LinkedIn import ──────────────────────────────────────────────────────────

export type ImportState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; added: number; alreadyHad: number; skipped: number; changed: number };

const MAX_FILE_BYTES = 4 * 1024 * 1024; // ~30,000 connections; LinkedIn caps networks at 30,000
const BATCH = 500;

export async function importLinkedIn(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { status: "error", message: "Choose your Connections.csv file." };
  if (file.size > MAX_FILE_BYTES) return { status: "error", message: "That file is too large (4 MB max)." };
  if (!/\.csv$/i.test(file.name)) return { status: "error", message: "Upload the .csv file, not the .zip. Unzip it first." };

  const parsed = parseLinkedInConnections(await file.text());
  if (!parsed.ok) return { status: "error", message: parsed.error };
  if (!parsed.connections.length) return { status: "error", message: "No connections found in that file." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return { status: "error", message: "Your session expired. Sign in again." };

  const rows = parsed.connections.map((c) => ({ ...c, user_id: userId, source: "linkedin", how_met: "LinkedIn connection" }));
  const withUrl = rows.filter((r) => r.linkedin_url);
  const withoutUrl = rows.filter((r) => !r.linkedin_url);

  // Who changed jobs since the last import (people we already have, matched by LinkedIn URL).
  const known: Known[] = [];
  for (let from = 0; withUrl.length; from += 1000) {
    const { data } = await supabase
      .from("contacts")
      .select("id, linkedin_url, company, role")
      .not("linkedin_url", "is", null)
      .order("id")
      .range(from, from + 999)
      .returns<Known[]>();
    known.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const changes = detectJobChanges(known, withUrl);

  let added = 0;
  for (let i = 0; i < withUrl.length; i += BATCH) {
    // ON CONFLICT DO NOTHING on (user_id, linkedin_url): people you already have are left untouched,
    // so importing the same file twice, or a newer export later, never creates duplicates.
    const { data, error } = await supabase
      .from("contacts")
      .upsert(withUrl.slice(i, i + BATCH), { onConflict: "user_id,linkedin_url", ignoreDuplicates: true })
      .select("id");
    if (error) {
      return { status: "error", message: `Imported ${added} before something went wrong. Try again; it won't duplicate anyone.` };
    }
    added += data?.length ?? 0;
  }
  if (withoutUrl.length) {
    const { data, error } = await supabase.from("contacts").insert(withoutUrl).select("id");
    if (!error) added += data?.length ?? 0;
  }

  // Keep their details current, and put the news on Today.
  let changed = 0;
  for (const c of changes) {
    const { error } = await supabase.from("contacts").update({ company: c.new_company, role: c.new_role }).eq("id", c.contact_id);
    if (!error) changed++;
  }
  if (changes.length) await supabase.from("job_changes").insert(changes);
  if (changed) refresh();

  return { status: "success", added, alreadyHad: withUrl.length + withoutUrl.length - added, skipped: parsed.skipped, changed };
}

// ─── Edit or delete an ask ────────────────────────────────────────────────────

const editAskSchema = z.object({
  id: z.uuid(),
  kind: z.enum(ASK_KINDS),
  title: z.string().trim().min(1, "Say what you're asking for.").max(300),
  deadline: z
    .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")])
    .optional()
    .transform((v) => v || null),
});

export async function editAsk(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = editAskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data: ask } = await supabase.from("asks").select("status, next_action_on").eq("id", id).maybeSingle();
  if (!ask) return failed("That ask was deleted. Refresh to see the latest.");
  const { today } = await userNow();
  const next_action_on = fitDeadline(ask.next_action_on, fields.deadline, ask.status, today);
  const { error } = await supabase.from("asks").update({ ...fields, next_action_on }).eq("id", id);
  if (error) return failed();
  refresh();
  return done(next_action_on !== ask.next_action_on ? "Saved. The next step moved up to fit the deadline." : "Saved.");
}

export async function deleteAsk(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failed();
  const supabase = await createClient();
  const { data: ask } = await supabase
    .from("asks")
    .select("id, contact_id, kind, title, status, next_action_on, deadline, follow_ups, closed_at, created_at")
    .eq("id", id.data)
    .maybeSingle();
  if (!ask) return failed("That ask was already deleted.");
  const { error } = await supabase.from("asks").delete().eq("id", id.data);
  if (error) return failed();
  refresh();
  return done(`Deleted "${ask.title}".`, { kind: "restore_ask", ask });
}
