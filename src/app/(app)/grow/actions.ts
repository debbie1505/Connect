"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { normalizeLinkedInUrl } from "@/lib/linkedin";
import { targetSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import type { SavedPaths } from "@/lib/village-data";

// Every action re-validates its input: a server action is a public HTTP endpoint. RLS stops
// cross-user writes no matter what; Zod stops bad data.

export type AddTargetState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** The submitted values, echoed back on error so the form keeps what the user typed. */
  values?: Record<string, string>;
};

export async function addTarget(_prev: AddTargetState, formData: FormData): Promise<AddTargetState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = targetSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form.", values: raw };
  const target = parsed.data;

  const supabase = await createClient();

  // Someone you already know doesn't belong in the "people to meet" queue.
  if (target.linkedin_url) {
    const { data: existing } = await supabase
      .from("contacts")
      .select("full_name")
      .eq("linkedin_url", target.linkedin_url)
      .maybeSingle();
    if (existing) return { status: "error", message: `${existing.full_name} is already one of your contacts.`, values: raw };
  }

  const { error } = await supabase.from("targets").insert(target);
  if (error?.code === "23505" && target.linkedin_url) {
    // Same LinkedIn link as an earlier target. If you removed them before, put them back in the queue.
    const { data: revived } = await supabase
      .from("targets")
      .update({ ...target, status: "queued", requested_on: null, village_checked_at: null })
      .eq("linkedin_url", target.linkedin_url)
      .eq("status", "dropped")
      .select("id");
    if (!revived?.length) return { status: "error", message: "That person is already on your list.", values: raw };
  } else if (error?.code === "23505") {
    return { status: "error", message: "That person is already on your list.", values: raw };
  } else if (error) {
    return { status: "error", message: "Couldn't add them. Try again.", values: raw };
  }

  refresh();
  return { status: "success", message: `Added ${target.full_name} to To reach.` };
}

// ─── Moving a target through the list ─────────────────────────────────────────

const targetOpSchema = z.object({
  id: z.uuid(),
  op: z.enum(["requested", "connected", "requeue", "drop"]),
});

export async function updateTarget(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = targetOpSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return failed();
  const { id, op } = parsed.data;

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("targets")
    .select("full_name, company, role, linkedin_url, why, status, requested_on, company_domain")
    .eq("id", id)
    .maybeSingle();
  if (!target) return failed("That person was already updated. Refresh to see the latest.");
  const { today } = await userNow();
  const before = { kind: "target" as const, id, status: target.status, requested_on: target.requested_on };

  switch (op) {
    case "requested": {
      if (target.status !== "queued") return failed("Already marked.");
      const { error } = await supabase.from("targets").update({ status: "requested", requested_on: today }).eq("id", id);
      if (error) return failed();
      // A sent request counts toward today's outreach goal, same as the counter on Today.
      await supabase.rpc("bump_daily_log", { p_day: today, p_field: "requests", p_delta: 1 });
      refresh();
      return done(`Request to ${target.full_name} marked as sent. It counts toward today's goal.`, { ...before, unbump_request: true });
    }
    case "connected": {
      if (target.status !== "queued" && target.status !== "requested") return failed("Already marked.");
      const contactId = await saveAsContact(supabase, target);
      if (!contactId) return failed("Couldn't save them as a contact. Try again.");
      await supabase.from("targets").update({ status: "connected", contact_id: contactId, connected_on: today }).eq("id", id);
      await supabase.rpc("bump_daily_log", { p_day: today, p_field: "accepts", p_delta: 1 });
      refresh();
      return done(`${target.full_name} accepted. They're now one of your contacts.`);
    }
    case "requeue": {
      if (target.status !== "requested") return failed("Already moved.");
      const { error } = await supabase.from("targets").update({ status: "queued", requested_on: null }).eq("id", id);
      if (error) return failed();
      refresh();
      return done(`${target.full_name} moved back to To reach.`, { ...before, unbump_request: false });
    }
    case "drop": {
      const { error } = await supabase.from("targets").update({ status: "dropped" }).eq("id", id);
      if (error) return failed();
      refresh();
      return done(`Removed ${target.full_name}.`, { ...before, unbump_request: false });
    }
  }
}

// ─── Warm intros ──────────────────────────────────────────────────────────────

const introSchema = z.union([
  z.object({ target: z.uuid(), contact: z.uuid() }),
  z.object({ target: z.uuid(), path: z.coerce.number().int().min(0).max(10) }),
]);

/**
 * "Ask Maya for an intro": adds an intro ask on the person who can introduce you, due today, so it
 * shows on Today with its follow-ups. The introducer is either one of your contacts, or one of the
 * Village paths saved on the target (read here on the server, never trusted from the form); a
 * Village introducer who isn't a contact yet is saved as one first.
 */
export async function askForIntro(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = introSchema.safeParse({
    target: formData.get("target"),
    contact: formData.get("contact") ?? undefined,
    path: formData.get("path") ?? undefined,
  });
  if (!parsed.success) return failed();
  const supabase = await createClient();
  const { data: target } = await supabase
    .from("targets")
    .select("full_name, company, village_paths")
    .eq("id", parsed.data.target)
    .maybeSingle<{ full_name: string; company: string | null; village_paths: SavedPaths | null }>();
  if (!target) return failed("That person is no longer on your list.");

  let contactId: string | null = null;
  let introducer = "";
  if ("contact" in parsed.data) {
    const { data: c } = await supabase.from("contacts").select("id, full_name").eq("id", parsed.data.contact).maybeSingle();
    if (!c) return failed("That contact no longer exists.");
    contactId = c.id;
    introducer = c.full_name;
  } else {
    const p = target.village_paths?.paths[parsed.data.path];
    if (!p) return failed("That intro path is no longer available. Refresh to see the latest.");
    introducer = p.name;
    const url = p.linkedin_url ? normalizeLinkedInUrl(p.linkedin_url) : null;
    if (url) {
      const { data: existing } = await supabase.from("contacts").select("id").eq("linkedin_url", url).maybeSingle();
      contactId = existing?.id ?? null;
    }
    if (!contactId) {
      const { data: created, error } = await supabase
        .from("contacts")
        .insert({ full_name: p.name.slice(0, 200), linkedin_url: url, role: p.headline?.slice(0, 200) ?? null, how_met: "Found through Village" })
        .select("id")
        .single();
      if (error || !created) return failed("Couldn't save the introducer as a contact. Try again.");
      contactId = created.id;
    }
  }

  const title = `Intro to ${target.full_name}${target.company ? ` (${target.company})` : ""}`.slice(0, 200);
  const { data: open } = await supabase
    .from("asks")
    .select("id")
    .eq("contact_id", contactId)
    .eq("title", title)
    .is("closed_at", null)
    .maybeSingle();
  if (open) return failed(`You already have this intro ask with ${introducer}. It's on Today.`);

  const { today } = await userNow();
  const { error } = await supabase.from("asks").insert({ contact_id: contactId, kind: "intro", title, next_action_on: today });
  if (error) return failed();
  refresh();
  return done(`Added an intro ask for ${introducer}. It's on Today, ready to send.`);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
type TargetFields = {
  full_name: string;
  company: string | null;
  role: string | null;
  linkedin_url: string | null;
  why: string | null;
  company_domain: string | null;
};

/**
 * They accepted: save them as a contact (or reuse the one with the same LinkedIn link) and log the
 * connection on their timeline. Returns the contact id, or null if saving failed.
 */
async function saveAsContact(supabase: Supabase, t: TargetFields): Promise<string | null> {
  const { data: created, error } = await supabase
    .from("contacts")
    .insert({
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
    const { data: existing } = await supabase.from("contacts").select("id").eq("linkedin_url", t.linkedin_url).maybeSingle();
    contactId = existing?.id ?? null;
  }
  if (!contactId) return null;

  await supabase
    .from("interactions")
    .insert({ contact_id: contactId, kind: "connection_request", summary: "Connected: they accepted my request" });
  return contactId;
}
