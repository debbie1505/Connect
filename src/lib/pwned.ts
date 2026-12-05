import "server-only";
import { createHash } from "node:crypto";

/**
 * How many times this password appears in known data breaches (Have I Been Pwned).
 *
 * Privacy: k-anonymity. Only the first 5 hex characters of the SHA-1 hash leave our server. HIBP
 * returns every breached hash suffix with that prefix and the match happens here, so HIBP never
 * learns the password or even its full hash. "Add-Padding" hides the response size too.
 *
 * Returns null if the service is unreachable. We fail open (allow the password) so an outage at a
 * third party can't stop people signing up; every other rule still applies.
 */
export async function timesPwned(password: string): Promise<number | null> {
  const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);

  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = await res.text();
    for (const line of body.split("\n")) {
      const [s, count] = line.trim().split(":");
      if (s === suffix) return Number(count) || 0; // padding rows have a count of 0
    }
    return 0;
  } catch {
    return null;
  }
}
