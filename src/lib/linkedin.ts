import { parseCsv } from "./csv";

/**
 * Canonical form of a LinkedIn profile URL, so the same person always matches:
 * "http://LinkedIn.com/in/Jane-Doe/?trk=x" → "https://www.linkedin.com/in/jane-doe".
 * Returns null for anything that isn't a linkedin.com/in/ profile link.
 */
export function normalizeLinkedInUrl(input: string | null | undefined): string | null {
  const raw = input?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;
  const match = url.pathname.match(/^\/in\/([^/]+)/i);
  if (!match) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(match[1]).toLowerCase();
  } catch {
    return null;
  }
  if (!slug || slug.length > 100) return null;
  return `https://www.linkedin.com/in/${encodeURIComponent(slug)}`;
}

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

/** LinkedIn's "Connected On" ("05 Dec 2026") → "2026-12-05". Null if unrecognized. */
export function parseConnectedOn(value: string | undefined): string | null {
  const m = value?.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (!m) return null;
  const month = MONTHS[m[2].toLowerCase()];
  if (!month) return null;
  const day = m[1].padStart(2, "0");
  const iso = `${m[3]}-${month}-${day}`;
  // Reject impossible dates like 31 Feb.
  return new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso) ? iso : null;
}

export type LinkedInConnection = {
  full_name: string;
  linkedin_url: string | null;
  email: string | null;
  company: string | null;
  role: string | null;
  connected_on: string | null;
};

export type LinkedInParseResult =
  | { ok: true; connections: LinkedInConnection[]; skipped: number }
  | { ok: false; error: string };

const clip = (s: string | undefined, max: number) => {
  const t = s?.trim();
  return t ? t.slice(0, max) : null;
};

/**
 * Parse LinkedIn's Connections.csv (Settings → Data privacy → Get a copy of your data → Connections).
 * The file starts with a few "Notes:" lines before the real header, so we search for the header row
 * instead of assuming it's first. Columns are matched by name, not position, in case LinkedIn reorders them.
 */
export function parseLinkedInConnections(text: string): LinkedInParseResult {
  const rows = parseCsv(text);
  const headerIndex = rows.findIndex((r) => {
    const cells = r.map((c) => c.trim().toLowerCase());
    return cells.includes("first name") && cells.includes("last name");
  });
  if (headerIndex === -1) {
    return {
      ok: false,
      error: "This doesn't look like LinkedIn's Connections.csv. It needs First Name and Last Name columns.",
    };
  }

  const header = rows[headerIndex].map((c) => c.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const idx = {
    first: col("first name"),
    last: col("last name"),
    url: col("url"),
    email: col("email address"),
    company: col("company"),
    position: col("position"),
    connected: col("connected on"),
  };
  const at = (r: string[], i: number) => (i >= 0 ? r[i] : undefined);

  const connections: LinkedInConnection[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const r of rows.slice(headerIndex + 1)) {
    if (r.every((c) => !c.trim())) continue; // blank line
    const full_name = [at(r, idx.first), at(r, idx.last)].map((s) => s?.trim()).filter(Boolean).join(" ").slice(0, 200);
    if (!full_name) {
      skipped++;
      continue;
    }
    const linkedin_url = normalizeLinkedInUrl(at(r, idx.url));
    // The same profile twice in one file: keep the first.
    if (linkedin_url) {
      if (seen.has(linkedin_url)) {
        skipped++;
        continue;
      }
      seen.add(linkedin_url);
    }
    const email = clip(at(r, idx.email), 320);
    connections.push({
      full_name,
      linkedin_url,
      email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
      company: clip(at(r, idx.company), 200),
      role: clip(at(r, idx.position), 200),
      connected_on: parseConnectedOn(at(r, idx.connected)),
    });
  }
  return { ok: true, connections, skipped };
}
