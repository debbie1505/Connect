/**
 * Turns a user-supplied `next` param into a same-site path.
 * Without this, /auth/callback?next=https://evil.com becomes an open redirect,
 * a classic phishing trick: a real login link that lands on an attacker's page.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/today"): string {
  if (!next) return fallback;
  // Must be a path on this site: starts with one "/", not "//" (protocol-relative) or "/\" (browsers treat it as "//").
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // Reject control characters, which some browsers strip and turn into "//".
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
