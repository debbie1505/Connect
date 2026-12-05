import { companyKey } from "./grow";

// New jobs in your network, from a LinkedIn re-import: compare each known person's Company and
// Position with the new file. Pure, so the rules are unit tested.

export type Known = { id: string; linkedin_url: string | null; company: string | null; role: string | null };
export type Incoming = { linkedin_url: string | null; company: string | null; role: string | null };
export type JobChange = {
  contact_id: string;
  old_company: string | null;
  old_role: string | null;
  new_company: string | null;
  new_role: string | null;
};

const sameRole = (a: string | null, b: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * People whose company changed, or whose title changed at the same company (a promotion).
 * A blank company in the new file is not a change: LinkedIn leaves it out when someone hides it.
 * Nor is a first company where we had none (that's just more detail, not news).
 */
export function detectJobChanges(known: Known[], incoming: Incoming[]): JobChange[] {
  const byUrl = new Map(known.filter((k) => k.linkedin_url).map((k) => [k.linkedin_url!, k]));
  const out: JobChange[] = [];
  for (const row of incoming) {
    const k = row.linkedin_url ? byUrl.get(row.linkedin_url) : undefined;
    if (!k || !row.company || !k.company) continue;
    const moved = companyKey(row.company) !== companyKey(k.company);
    const promoted = !moved && !!row.role && !!k.role && !sameRole(row.role, k.role);
    if (moved || promoted) {
      out.push({ contact_id: k.id, old_company: k.company, old_role: k.role, new_company: row.company, new_role: row.role ?? null });
    }
  }
  return out;
}

/** "Software Engineer at Stripe" (either part may be missing). */
export function jobLine(role: string | null, company: string | null): string {
  return [role, company].filter(Boolean).join(" at ");
}
