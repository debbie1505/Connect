"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { done, failed, type ActionResult } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import { normalizeDomain } from "@/lib/village-data";

const addSchema = z.object({
  name: z.string().trim().min(1, "Enter the company's name.").max(120, "Keep the name under 120 characters."),
  domain: z.string().trim().max(253).optional().default(""),
  why: z.string().trim().max(300, "Keep the reason under 300 characters.").optional().default(""),
});

export async function addCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = addSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failed(parsed.error.issues[0]?.message);
  const { name, why } = parsed.data;
  const domain = parsed.data.domain ? normalizeDomain(parsed.data.domain) : null;
  if (parsed.data.domain && !domain) return failed("Enter the website like stripe.com, or leave it empty.");

  const supabase = await createClient();
  const { error } = await supabase.from("target_companies").insert({ name, domain, why: why || null });
  if (error?.code === "23505") return failed(`${name} is already on your list.`);
  if (error) return failed();
  refresh();
  return done(`Added ${name}. See who you know there below.`);
}

export async function removeCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return failed();
  const supabase = await createClient();
  const { data: c } = await supabase.from("target_companies").select("id, name, domain, why, created_at").eq("id", id.data).maybeSingle();
  if (!c) return failed("Already removed.");
  const { error } = await supabase.from("target_companies").delete().eq("id", c.id);
  if (error) return failed();
  refresh();
  return done(`Removed ${c.name}.`, { kind: "company_restore", company: c });
}
