import { parseCsv } from "./csv";
import type { OwnProfile } from "./ai/prompts";

// The user's own profile from LinkedIn's data download (Settings → Data privacy → Get a copy of
// your data): Profile.csv, Positions.csv and Education.csv, recognized by their columns, not their
// file names. Profile.csv also holds an address and a birth date: they are never read.

export type ProfileFile = { name: string; text: string };
export type ProfileParse =
  | { ok: true; profile: OwnProfile & { summary: string | null }; used: string[] }
  | { ok: false; error: string };

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

/** "Jun 2024" → "2024-06-01", "2024" → "2024-01-01", anything else → null. */
export function exportDate(value: string | undefined): string | null {
  const v = value?.trim() ?? "";
  const my = v.match(/^([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (my && MONTHS[my[1]!.toLowerCase()]) return `${my[2]}-${MONTHS[my[1]!.toLowerCase()]}-01`;
  const y = v.match(/^(\d{4})$/);
  return y ? `${y[1]}-01-01` : null;
}

function table(text: string): { header: string[]; rows: string[][] } | null {
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim()));
  if (!rows.length) return null;
  return { header: rows[0]!.map((c) => c.trim().toLowerCase()), rows: rows.slice(1) };
}

const cell = (t: { header: string[] }, r: string[], name: string) => {
  const i = t.header.indexOf(name);
  const v = i >= 0 ? r[i]?.trim() : "";
  return v ? v : null;
};

export function parseProfileExport(files: ProfileFile[]): ProfileParse {
  let full_name = "";
  let headline: string | null = null;
  let summary: string | null = null;
  let location: OwnProfile["location"] = null;
  const work: OwnProfile["work_history"] = [];
  const schools: OwnProfile["education_history"] = [];
  const used: string[] = [];

  for (const f of files) {
    const t = table(f.text);
    if (!t) continue;
    const has = (...cols: string[]) => cols.every((c) => t.header.includes(c));
    if (has("first name", "last name", "headline")) {
      const r = t.rows[0];
      if (!r) continue;
      full_name = [cell(t, r, "first name"), cell(t, r, "last name")].filter(Boolean).join(" ");
      headline = cell(t, r, "headline");
      summary = cell(t, r, "summary");
      const geo = cell(t, r, "geo location");
      location = geo ? { city: geo, country: null } : null;
      used.push(f.name);
    } else if (has("company name", "title")) {
      for (const r of t.rows) {
        const title = cell(t, r, "title");
        if (!title) continue;
        const company = cell(t, r, "company name");
        work.push({
          title,
          company: company ? { name: company } : null,
          start_date: exportDate(cell(t, r, "started on") ?? undefined),
          end_date: exportDate(cell(t, r, "finished on") ?? undefined),
          description: cell(t, r, "description"),
        });
      }
      used.push(f.name);
    } else if (has("school name")) {
      for (const r of t.rows) {
        const institute = cell(t, r, "school name");
        if (!institute) continue;
        schools.push({ institute, degree: cell(t, r, "degree name"), field_of_study: null, end_date: exportDate(cell(t, r, "end date") ?? undefined) });
      }
      used.push(f.name);
    }
  }

  if (!used.length) {
    return { ok: false, error: "These don't look like LinkedIn's Profile.csv, Positions.csv or Education.csv." };
  }
  if (!headline && !summary && !work.length) {
    return { ok: false, error: "There isn't enough here to write from. Add Positions.csv, or write a few lines yourself." };
  }
  // Current jobs first, then most recent.
  work.sort((a, b) => Number(!!a.end_date) - Number(!!b.end_date) || (b.start_date ?? "").localeCompare(a.start_date ?? ""));
  schools.sort((a, b) => (b.end_date ?? "").localeCompare(a.end_date ?? ""));
  return { ok: true, profile: { full_name, headline, summary, location, work_history: work, education_history: schools }, used };
}
