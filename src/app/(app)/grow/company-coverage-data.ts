import "server-only";
import { companyKey } from "@/lib/grow";
import { createClient } from "@/lib/supabase/server";

export type CompanyRow = { id: string; name: string; domain: string | null; why: string | null };
export type Person = { id: string; full_name: string; role: string | null; company: string | null; company_domain: string | null };
export type Reaching = Person & { status: "queued" | "requested" | "connected" };

/** A person is at the company when the company name matches (companyKey) or the website does. */
export function atCompany(c: CompanyRow, p: { company: string | null; company_domain: string | null }): boolean {
  const key = companyKey(c.name);
  return (!!key && companyKey(p.company) === key) || (!!c.domain && p.company_domain === c.domain);
}

/** The user's target companies with the contacts they know there and the people they're reaching. */
export async function loadCoverage(onlyId?: string) {
  const supabase = await createClient();
  let q = supabase.from("target_companies").select("id, name, domain, why").order("created_at");
  if (onlyId) q = q.eq("id", onlyId);
  const [{ data: companies }, { data: contacts }, { data: targets }] = await Promise.all([
    q.returns<CompanyRow[]>(),
    supabase.from("contacts").select("id, full_name, role, company, company_domain").not("company", "is", null).limit(20000).returns<Person[]>(),
    supabase
      .from("targets")
      .select("id, full_name, role, company, company_domain, status")
      .in("status", ["queued", "requested", "connected"])
      .limit(5000)
      .returns<Reaching[]>(),
  ]);
  return (companies ?? []).map((c) => ({
    company: c,
    known: (contacts ?? []).filter((p) => atCompany(c, p)),
    // Connected targets are contacts already; counting them twice would inflate coverage.
    reaching: (targets ?? []).filter((t) => t.status !== "connected" && atCompany(c, t)),
  }));
}
