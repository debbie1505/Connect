import { z } from "zod";
import { ASK_KINDS } from "./asks";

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
    .enum(["", "14", "30", "60", "90", "180"])
    .optional()
    .transform((v) => (v ? Number(v) : null)),
  ask_kind: z
    .enum(["", ...ASK_KINDS])
    .optional()
    .transform((v) => v || null),
  ask_detail: optionalText(250),
});
