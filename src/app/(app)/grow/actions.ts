"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { targetSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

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
    if (!revived?.length) return { status: "error", message: "That person is already in your queue.", values: raw };
  } else if (error?.code === "23505") {
    return { status: "error", message: "That person is already in your queue.", values: raw };
  } else if (error) {
    return { status: "error", message: "Couldn't add them. Try again.", values: raw };
  }

  refresh();
  return { status: "success", message: `Added ${target.full_name} to your queue.` };
}

// ─── Moving a target through the queue ────────────────────────────────────────

const targetOpSchema = z.object({
  id: z.uuid(),
  op: z.enum(["requested", "connected", "requeue", "drop", "delete"]),
});

export async function updateTarget(formData: FormData): Promise<void> {
  const parsed = targetOpSchema.safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return;
  const { id, op } = parsed.data;

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("targets")
    .select("full_name, company, role, linkedin_url, why, status, company_domain")
    .eq("id", id)
    .maybeSingle();
  if (!target) return;
  const { today } = await userNow();

  switch (op) {
    case "requested": {
      if (target.status !== "queued") return;
      await supabase.from("targets").update({ status: "requested", requested_on: today }).eq("id", id);
      // A sent request counts toward today's outreach goal, same as the counter on Today.
      await supabase.rpc("bump_daily_log", { p_day: today, p_field: "requests", p_delta: 1 });
      break;
    }
    case "connected": {
      if (target.status !== "queued" && target.status !== "requested") return;
      const contactId = await saveAsContact(supabase, target);
      if (!contactId) return;
      await supabase.from("targets").update({ status: "connected", contact_id: contactId }).eq("id", id);
      await supabase.rpc("bump_daily_log", { p_day: today, p_field: "accepts", p_delta: 1 });
      break;
    }
    case "requeue": {
      if (target.status !== "requested") return;
      await supabase.from("targets").update({ status: "queued", requested_on: null }).eq("id", id);
      break;
    }
    case "drop": {
      await supabase.from("targets").update({ status: "dropped" }).eq("id", id);
      break;
    }
    case "delete": {
      await supabase.from("targets").delete().eq("id", id);
      break;
    }
  }

  refresh();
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
      company_domain: t.company_domain,
      role: t.role,
      linkedin_url: t.linkedin_url,
      how_met: t.why ? `Reached out: ${t.why}`.slice(0, 500) : "Reached out from my growth queue",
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
