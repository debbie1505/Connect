import { z } from "zod";
import { normalizeDomain } from "./village-data";
import { ASK_KINDS } from "./asks";
import { normalizeLinkedInUrl } from "./linkedin";

/**
 * Optional free-text field. Accepts a missing field as well as an empty one: browsers don't send
 * fields that aren't rendered (like "What exactly?" when no ask is picked), so `undefined` is normal.
 * Blank or whitespace-only text becomes null so the database stores "no value", not "".
 */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((s) => s || null);

export const quickAddSchema = z.object({
  full_name: z.string({ error: "Enter a name." }).trim().min(1, "Enter a name.").max(200),
  company: optionalText(200),
  role: optionalText(200),
  how_met: optionalText(500),
  cadence_days: z
    .enum(["", "14", "30", "60", "90", "180", "365"])
    .optional()
    .transform((v) => (v ? Number(v) : null)),
  ask_kind: z
    .enum(["", ...ASK_KINDS])
    .optional()
    .transform((v) => v || null),
  ask_detail: optionalText(250),
  ask_deadline: z
    .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")])
    .optional()
    .transform((v) => v || null),
});

// ─── Full contact form (create + edit) ────────────────────────────────────────


export const CADENCE_VALUES = ["", "14", "30", "60", "90", "180", "365"] as const;

/** "Mentor, Stripe,  alumni ,mentor" → ["mentor", "stripe", "alumni"]. */
export function parseTags(input: string | undefined): string[] {
  const tags = (input ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40))
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 20);
}

export const contactSchema = z.object({
  full_name: z.string({ error: "Enter a name." }).trim().min(1, "Enter a name.").max(200),
  company: optionalText(200),
  role: optionalText(200),
  email: optionalText(320).refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email address."),
  linkedin_url: optionalText(500)
    .refine((v) => v === null || normalizeLinkedInUrl(v) !== null, "Use a LinkedIn profile link, like linkedin.com/in/name.")
    .transform((v) => normalizeLinkedInUrl(v)),
  how_met: optionalText(500),
  notes: optionalText(10000),
  tags: z.string().max(1000).optional().transform(parseTags),
  cadence_days: z
    .enum(CADENCE_VALUES)
    .optional()
    .transform((v) => (v ? Number(v) : null)),
});

export type ContactInput = z.infer<typeof contactSchema>;

// ─── Timeline + asks ──────────────────────────────────────────────────────────

export const INTERACTION_KINDS = [
  "message",
  "email",
  "call",
  "meeting",
  "event",
  "comment",
  "connection_request",
  "note",
] as const;

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");

export const interactionSchema = z.object({
  contact_id: z.uuid(),
  kind: z.enum(INTERACTION_KINDS),
  occurred_on: isoDay,
  summary: optionalText(5000),
});

export const askSchema = z.object({
  contact_id: z.uuid(),
  kind: z.enum(ASK_KINDS),
  title: z.string({ error: "Say what you're asking for." }).trim().min(1, "Say what you're asking for.").max(300),
  next_action_on: isoDay,
  deadline: z
    .union([isoDay, z.literal("")])
    .optional()
    .transform((v) => v || null),
});

/**
 * Make free text safe to embed in a PostgREST `or=(…)` filter: drop the characters that are
 * syntax there (commas, parentheses, quotes, backslashes) and the LIKE wildcards % and _.
 */
export function sanitizeSearch(q: string | undefined | null): string {
  return (q ?? "").replace(/[,()"'\\%_*:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
}

// ─── Growth queue ─────────────────────────────────────────────────────────────

export const targetSchema = z.object({
  // Filled by "Fill from LinkedIn" (Village); lets Village look the company up later.
  company_domain: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v?.trim()) return null;
      const d = normalizeDomain(v);
      if (!d) ctx.addIssue({ code: "custom", message: "That company website doesn't look right." });
      return d;
    }),
  full_name: z.string({ error: "Enter a name." }).trim().min(1, "Enter a name.").max(200),
  company: optionalText(200),
  role: optionalText(200),
  linkedin_url: optionalText(500)
    .refine((v) => v === null || normalizeLinkedInUrl(v) !== null, "Use a LinkedIn profile link, like linkedin.com/in/name.")
    .transform((v) => normalizeLinkedInUrl(v)),
  why: optionalText(500),
});
