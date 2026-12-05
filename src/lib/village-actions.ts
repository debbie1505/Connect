"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { normalizeLinkedInUrl } from "@/lib/linkedin";
import { createClient } from "@/lib/supabase/server";
import { deleteVillageLink, getVillage } from "@/lib/village";
import { currentJob, normalizeDomain, villageProblem } from "@/lib/village-data";

// Server actions are public endpoints: every input is re-validated here.

export async function disconnectVillage(): Promise<void> {
  await deleteVillageLink();
  refresh();
}

export type LinkedInFill =
  | { ok: true; full_name: string; role: string | null; company: string | null; company_domain: string | null }
  | { ok: false; message: string; url?: string };

/** "Fill from LinkedIn": Village's profile for a LinkedIn link. Free when Village has it cached, else 1 credit. */
export async function fillFromLinkedIn(rawUrl: string): Promise<LinkedInFill> {
  const url = normalizeLinkedInUrl(typeof rawUrl === "string" ? rawUrl : "");
  if (!url) return { ok: false, message: "Paste a LinkedIn profile link first, like linkedin.com/in/name." };
  const village = await getVillage();
  if (!village) return { ok: false, message: "Connect Village in Settings first.", url: "/settings" };
  try {
    const p = await village.people.enrich(url, { timeoutMs: 20_000 });
    return { ok: true, full_name: p.full_name.slice(0, 200), ...currentJob(p) };
  } catch (error) {
    return { ok: false, ...villageProblem(error) };
  }
}

const domainOp = z.object({ id: z.uuid(), domain: z.string().max(300).optional(), from: z.enum(["website", "linkedin"]) });

/**
 * Contact page: record the contact's company website so Village can look the company up, either
 * typed in, or read from their LinkedIn profile through Village.
 */
export async function setContactDomain(formData: FormData): Promise<void> {
  const parsed = domainOp.safeParse({
    id: formData.get("id"),
    domain: formData.get("domain") ?? undefined,
    from: formData.get("from"),
  });
  if (!parsed.success) return;
  const { id, from } = parsed.data;
  const supabase = await createClient();

  let domain: string | null = null;
  if (from === "website") {
    domain = normalizeDomain(parsed.data.domain);
  } else {
    const { data: contact } = await supabase.from("contacts").select("linkedin_url").eq("id", id).maybeSingle();
    const village = await getVillage();
    if (!contact?.linkedin_url || !village) return;
    try {
      const p = await village.people.enrich(contact.linkedin_url, { timeoutMs: 20_000 });
      domain = currentJob(p).company_domain;
    } catch {
      return;
    }
  }
  if (!domain) return;
  await supabase.from("contacts").update({ company_domain: domain }).eq("id", id);
  refresh();
}
