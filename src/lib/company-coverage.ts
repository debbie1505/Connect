// Target companies: how well the user is covered at each one. Pure functions, no I/O.

export type RoleGroup = "recruiting" | "engineering" | "leadership" | "other";

export const ROLE_GROUP_LABEL: Record<RoleGroup, string> = {
  recruiting: "Recruiting",
  engineering: "Engineering",
  leadership: "Managers and leaders",
  other: "Everyone else",
};

/** Roles worth having someone in at a company you want to join, and the gap text when you don't. */
export const KEY_GROUPS: { group: RoleGroup; gap: string; search: string }[] = [
  { group: "recruiting", gap: "No recruiter yet", search: "recruiter" },
  { group: "engineering", gap: "No engineer yet", search: "software engineer" },
  { group: "leadership", gap: "No manager yet", search: "engineering manager" },
];

const RECRUITING = /\b(recruit\w*|talent|sourc(er|ing)|university relations|campus|hr|human resources|people partner)\b/i;
const LEADERSHIP = /\b(manager|director|head of|vp|vice president|chief|cto|ceo|coo|founder|co-founder|lead|principal)\b/i;
const ENGINEERING = /\b(engineer\w*|developer|swe|sde|software|programmer|devops|sre|data scientist|machine learning|ml|architect)\b/i;

/** Recruiting first (a "technical recruiter" is a recruiter), then leadership ("engineering manager"), then engineering. */
export function roleGroup(role: string | null | undefined): RoleGroup {
  if (!role) return "other";
  if (RECRUITING.test(role)) return "recruiting";
  if (LEADERSHIP.test(role) && !/\b(intern|co-?op)\b/i.test(role)) return "leadership";
  if (ENGINEERING.test(role)) return "engineering";
  return "other";
}

/** The key roles nobody the user knows (or is reaching) at the company has. */
export function gaps(roles: (string | null)[]): typeof KEY_GROUPS {
  const have = new Set(roles.map(roleGroup));
  return KEY_GROUPS.filter((k) => !have.has(k.group));
}

/** A LinkedIn people search the user opens themselves (Conexus never fetches LinkedIn). */
export function linkedInPeopleSearch(keywords: string): string {
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(keywords.trim().slice(0, 200))}`;
}
