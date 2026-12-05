// Network growth: the target queue and warm paths. Pure functions, so they're unit tested.

export const TARGET_STATUSES = ["queued", "requested", "connected", "dropped"] as const;
export type TargetStatus = (typeof TARGET_STATUSES)[number];

const SUFFIXES = new Set([
  "inc", "incorporated", "llc", "ltd", "limited", "corp", "corporation", "co", "company", "plc", "gmbh", "sa", "ag",
]);

/**
 * A comparable key for a company name, so "Stripe, Inc.", "stripe" and "STRIPE INC" all match.
 * Lowercases, turns "&" into "and", drops punctuation, a leading "the" and legal suffixes.
 * Returns null for blank input.
 */
export function companyKey(name: string | null | undefined): string | null {
  if (!name) return null;
  const words = name
    .toLowerCase()
    // Dotted abbreviations ("S.A.", "L.L.C.") become one word before punctuation is dropped.
    .replace(/(^|\s)((?:\p{L}\.){2,})/gu, (_, lead: string, abbr: string) => lead + abbr.replace(/\./g, ""))
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words[0] === "the" && words.length > 1) words.shift();
  while (words.length > 1 && SUFFIXES.has(words[words.length - 1]!)) words.pop();
  const key = words.join(" ");
  return key || null;
}

export type PathContact = {
  id: string;
  full_name: string;
  role: string | null;
  company: string | null;
  last_touch_at: string | null;
};

/**
 * Warm paths: for each company key, the people you already know there, warmest first
 * (most recently in touch, then never-touched, alphabetically).
 */
export function warmPathsByCompany(contacts: PathContact[]): Map<string, PathContact[]> {
  const byCompany = new Map<string, PathContact[]>();
  for (const c of contacts) {
    const key = companyKey(c.company);
    if (!key) continue;
    const list = byCompany.get(key) ?? [];
    list.push(c);
    byCompany.set(key, list);
  }
  for (const list of byCompany.values()) {
    list.sort((a, b) => {
      if (a.last_touch_at && b.last_touch_at) return b.last_touch_at.localeCompare(a.last_touch_at);
      if (a.last_touch_at) return -1;
      if (b.last_touch_at) return 1;
      return a.full_name.localeCompare(b.full_name);
    });
  }
  return byCompany;
}

/** The people you know at a target's company, leaving out the target itself once it's a contact. */
export function warmPathsFor(
  target: { company: string | null; contact_id?: string | null },
  paths: Map<string, PathContact[]>,
): PathContact[] {
  const key = companyKey(target.company);
  if (!key) return [];
  return (paths.get(key) ?? []).filter((c) => c.id !== target.contact_id);
}
