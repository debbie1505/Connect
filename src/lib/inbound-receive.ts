import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { dayIn, isValidTimeZone } from "@/lib/dates";
import { candidateAddresses, tokenFrom } from "./inbound";

// Log by email: Resend receives mail for <token>@INBOUND_DOMAIN and calls /api/inbound. We find the
// user by token, the contacts by email address, and log one touch each (plus one message toward the
// daily goal). Emails we can't match wait on Today under "Emails to sort".

export const inboundDomain = () => process.env.INBOUND_DOMAIN?.trim().toLowerCase() || null;

export function inboundConfigured(): boolean {
  return !!(inboundDomain() && process.env.RESEND_WEBHOOK_SECRET && process.env.RESEND_API_KEY && process.env.SUPABASE_SECRET_KEY);
}

export type InboundEvent = { email_id: string; created_at: string; from: string; to: string[]; cc?: string[]; bcc?: string[]; received_for?: string[]; subject: string };
export type InboundResult = "logged" | "unmatched" | "duplicate" | "unknown_address";

export async function receiveEmail(event: InboundEvent): Promise<InboundResult> {
  const admin = createAdminClient();
  const domain = inboundDomain();
  if (!admin || !domain) throw new Error("inbound: not configured");

  const token = tokenFrom([...(event.received_for ?? []), ...event.to, ...(event.cc ?? []), ...(event.bcc ?? [])], domain);
  if (!token) return "unknown_address";
  const { data: profile } = await admin.from("profiles").select("id, time_zone").eq("log_token", token).maybeSingle<{ id: string; time_zone: string | null }>();
  if (!profile) return "unknown_address";
  const userId = profile.id;

  // The webhook carries headers only; the quoted headers of a forward are in the body.
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data: full, error: getError } = await resend.emails.receiving.get(event.email_id);
  if (getError || !full) throw new Error(`inbound: couldn't fetch email: ${getError?.message ?? "empty"}`);
  const [{ data: user }, { data: gmail }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("google_accounts").select("email").eq("user_id", userId),
  ]);
  // The user's own addresses: the sign-in email and every connected Gmail account.
  const own = [...(user.user?.email ? [user.user.email] : []), ...(gmail ?? []).map((g) => g.email as string)];

  const addresses = candidateAddresses(
    { from: full.from, to: full.to, cc: full.cc, bcc: full.bcc, text: full.text },
    { inboundDomain: domain, own },
  );

  // Every query filters by user_id: the secret key bypasses row-level security.
  const { data: withEmail } = await admin.from("contacts").select("id, email").eq("user_id", userId).not("email", "is", null).limit(20000);
  const contactIds = (withEmail ?? []).filter((c) => addresses.includes(String(c.email).trim().toLowerCase())).map((c) => c.id as string);
  const receivedAt = event.created_at || new Date().toISOString();
  const subject = (full.subject || event.subject || "").trim().slice(0, 300) || null;

  const { error: insertError } = await admin.from("inbound_emails").insert({
    user_id: userId,
    resend_id: event.email_id,
    subject,
    addresses,
    status: contactIds.length ? "logged" : "unmatched",
    contact_ids: contactIds,
    received_at: receivedAt,
  });
  if (insertError?.code === "23505") return "duplicate"; // a redelivered webhook
  if (insertError) throw new Error(`inbound: couldn't save: ${insertError.message}`);
  if (!contactIds.length) return "unmatched";

  await logTouches(admin, { userId, contactIds, subject, receivedAt, timeZone: profile.time_zone });
  return "logged";
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** One "email" interaction per contact (which also resets their keep-in-touch date), one message toward the goal. */
export async function logTouches(
  admin: Admin,
  { userId, contactIds, subject, receivedAt, timeZone }: { userId: string; contactIds: string[]; subject: string | null; receivedAt: string; timeZone: string | null },
) {
  const summary = subject ? `Emailed: ${subject}` : "Emailed";
  const { error } = await admin
    .from("interactions")
    .insert(contactIds.map((contact_id) => ({ user_id: userId, contact_id, kind: "email", summary, occurred_at: receivedAt })));
  if (error) throw new Error(`inbound: couldn't log: ${error.message}`);
  const day = isValidTimeZone(timeZone) ? dayIn(timeZone, new Date(receivedAt)) : receivedAt.slice(0, 10);
  await admin.rpc("bump_messages_for", { p_user: userId, p_day: day });
}
