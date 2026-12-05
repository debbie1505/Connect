// Pure helpers for Village data: no network, no secrets, so they are unit-tested.

/** One warm intro path, trimmed to what Conexus shows (and stores in targets.village_paths). */
export type VillagePath = {
  /** The person who can introduce you. */
  name: string;
  linkedin_url: string | null;
  headline: string | null;
  /** 1 = you know them directly, 2 = through one person, 3 = through two. */
  degree: 1 | 2 | 3;
  /** Village's own label for how strong the path is, like "Very Good". */
  strength: string | null;
  /** Why the path exists, like "Worked together at Stripe (2019–2021)". */
  reason: string | null;
  /** A teammate whose network the path starts from; null when it starts from you. */
  via: string | null;
};

export type SavedPaths = { count: number; paths: VillagePath[] };

type Profile = { first_name: string; last_name: string; linkedin_url: string; headline: string };
type RawPath = {
  degree: 1 | 2 | 3;
  summary?: { score_label?: string; description?: string };
  starters: { profile: Profile; is_current_user: boolean; score_description?: string }[];
  introducer: { profile: Profile; score_label: string; score_meta: { title: string; description: string }[] };
  score_meta: { title: string; description: string }[];
};

const fullName = (p: Profile) => `${p.first_name} ${p.last_name}`.trim();
const text = (s: string | null | undefined, max = 300) => (s?.trim() ? s.trim().slice(0, max) : null);

/** Village's person-paths answer → the few paths Conexus shows, strongest first (Village's order). */
export function compactPaths(raw: { count: number; paths: RawPath[] } | null, keep = 3): SavedPaths {
  if (!raw) return { count: 0, paths: [] };
  const paths = raw.paths.slice(0, keep).map((p): VillagePath => {
    const meta = p.introducer.score_meta[0] ?? p.score_meta[0];
    const starter = p.starters.find((s) => !s.is_current_user);
    return {
      name: fullName(p.introducer.profile),
      linkedin_url: p.introducer.profile.linkedin_url || null,
      headline: text(p.introducer.profile.headline, 200),
      degree: p.degree,
      strength: text(p.introducer.score_label ?? p.summary?.score_label, 40),
      reason: meta ? text(meta.description || meta.title) : text(p.summary?.description),
      via: starter && !p.starters.some((s) => s.is_current_user) ? fullName(starter.profile) : null,
    };
  });
  return { count: raw.count, paths };
}

/**
 * A company website as Village wants it: "https://www.Stripe.com/about" → "stripe.com".
 * Returns null for anything that isn't a plausible domain (a company *name* like "Stripe" included:
 * we never guess a domain from a name).
 */
export function normalizeDomain(input: string | null | undefined): string | null {
  const raw = input?.trim().toLowerCase();
  if (!raw || /\s/.test(raw)) return null;
  let host: string;
  try {
    host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    return null;
  }
  host = host.replace(/^www\./, "");
  const label = "[a-z0-9]([a-z0-9-]*[a-z0-9])?";
  if (!new RegExp(`^${label}(\\.${label})+$`).test(host)) return null;
  if (!/\.[a-z]{2,}$/.test(host) || host.length > 253) return null;
  // LinkedIn is where people are, not their employer.
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return null;
  return host;
}

export type VillageProblem = { message: string; url?: string };

/** A Village error in words the user can act on, with the link that fixes it when there is one. */
export function villageProblem(error: unknown): VillageProblem {
  const e = error as { code?: string; message?: string; topupUrl?: string | null; syncUrl?: string | null } | null;
  switch (e?.code) {
    case "out_of_credits":
    case "spending_limit":
      return { message: "Your Village account is out of credits.", url: e.topupUrl ?? undefined };
    case "not_connected":
    case "not_synced":
      return { message: "Finish setting up your network in Village first.", url: "/auth/village/setup" };
    case "grant_required":
    case "insufficient_scope":
    case "app_access_revoked":
      return { message: "Village access ended. Connect Village again.", url: "/auth/village" };
    case "not_found":
      return { message: "Village couldn't find that profile." };
    case "rate_limited":
      return { message: "Village is busy. Try again in a minute." };
    default:
      return { message: "Couldn't reach Village. Try again." };
  }
}

type Job = { title: string; end_date: string | null; company: { name: string; domain?: string | null; website?: string | null } | null };

/** Someone's current job from a Village profile: role, company name and company domain. */
export function currentJob(p: { headline: string | null; work_relevant: Job | null; work_history: Job[] }) {
  const job = p.work_relevant ?? p.work_history.find((w) => !w.end_date) ?? null;
  return {
    role: (job?.title || p.headline || "").slice(0, 200) || null,
    company: job?.company?.name?.slice(0, 200) || null,
    company_domain: normalizeDomain(job?.company?.domain ?? job?.company?.website ?? null),
  };
}
