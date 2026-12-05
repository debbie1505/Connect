"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { dayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

// "Emails to sort": a forwarded or BCC'd email we couldn't match to a contact by address.

const assignSchema = z.object({ id: z.uuid(), contact_id: z.uuid() });

/** Log the email to the chosen contact, and remember the address for next time if they had none. */
export async function assignInbound(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = assignSchema.safeParse({ id: formData.get("id"), contact_id: formData.get("contact_id") });
  if (!parsed.success) return failed();
  const { id, contact_id } = parsed.data;
  const supabase = await createClient();
  const [{ data: email }, { data: contact }] = await Promise.all([
    supabase.from("inbound_emails").select("status, subject, addresses, received_at").eq("id", id).maybeSingle(),
    supabase.from("contacts").select("full_name, email").eq("id", contact_id).maybeSingle(),
  ]);
  if (!email || !contact) return failed("That email or contact no longer exists.");
  if (email.status !== "unmatched") return done("Already sorted.");

  // Claim it first, so a double press can't log it twice.
  const { data: claimed } = await supabase
    .from("inbound_emails")
    .update({ status: "logged", contact_ids: [contact_id] })
    .eq("id", id)
    .eq("status", "unmatched")
    .select("id");
  if (!claimed?.length) return done("Already sorted.");

  const { error } = await supabase.from("interactions").insert({
    contact_id,
    kind: "email",
    summary: email.subject ? `Emailed: ${email.subject}` : "Emailed",
    occurred_at: email.received_at,
  });
  if (error) {
    await supabase.from("inbound_emails").update({ status: "unmatched", contact_ids: [] }).eq("id", id);
    return failed();
  }
  const { timeZone } = await userNow();
  await supabase.rpc("bump_daily_log", { p_day: dayIn(timeZone, new Date(email.received_at)), p_field: "messages", p_delta: 1 });

  const learned = !contact.email && email.addresses.length === 1 ? email.addresses[0]! : null;
  if (learned) await supabase.from("contacts").update({ email: learned }).eq("id", contact_id);
  refresh();
  return done(
    learned
      ? `Logged to ${contact.full_name}. Emails with ${learned} will log to them automatically from now on.`
      : `Logged to ${contact.full_name}.`,
  );
}

export async function dismissInbound(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failed();
  const supabase = await createClient();
  const { error } = await supabase.from("inbound_emails").update({ status: "dismissed" }).eq("id", id.data).eq("status", "unmatched");
  if (error) return failed();
  refresh();
  return done("Dismissed. Nothing was logged.", { kind: "inbound_restore", id: id.data });
}
