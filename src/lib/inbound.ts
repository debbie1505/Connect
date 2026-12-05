// Log by email, the pure part: whose address an email was sent to, and who else is on it.
// src/lib/inbound-receive.ts does the I/O.

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
/** Most addresses kept per email: enough for a group thread, not a mailing list. */
export const MAX_ADDRESSES = 20;

export function logAddress(token: string, domain: string): string {
  return `${token}@${domain}`;
}

/** "Priya Shah <Priya@Acme.com>" → "priya@acme.com" (null when there's no address). */
export function parseAddress(value: string | null | undefined): string | null {
  const m = value?.match(EMAIL);
  return m ? m[0]!.toLowerCase() : null;
}

/** The user's log token, from whichever recipient is on the inbound domain. */
export function tokenFrom(recipients: string[], domain: string): string | null {
  const suffix = `@${domain.toLowerCase()}`;
  for (const r of recipients) {
    const a = parseAddress(r);
    if (!a?.endsWith(suffix)) continue;
    const local = a.slice(0, -suffix.length).split("+")[0]!;
    if (/^[a-z0-9]{16}$/.test(local)) return local;
  }
  return null;
}

/**
 * Everyone else on the email, lower-cased: To, Cc and Bcc when the user BCC'd their log address, plus
 * the From/To/Cc lines of a forwarded message (Gmail, Outlook and Apple Mail all quote them).
 * Never the inbound domain or the user's own addresses (the sender of what reaches us is the user).
 */
export function candidateAddresses(
  email: { from: string; to: string[]; cc?: string[] | null; bcc?: string[] | null; text?: string | null },
  { inboundDomain, own }: { inboundDomain: string; own: string[] },
): string[] {
  const skip = new Set([email.from, ...own].map(parseAddress).filter((a): a is string => !!a));
  const domain = `@${inboundDomain.toLowerCase()}`;
  const found: string[] = [];
  const add = (a: string | null) => {
    if (a && !skip.has(a) && !a.endsWith(domain) && !found.includes(a)) found.push(a);
  };
  for (const r of [...email.to, ...(email.cc ?? []), ...(email.bcc ?? [])]) add(parseAddress(r));
  for (const line of (email.text ?? "").split(/\r?\n/)) {
    const m = line.match(/^[>\s*]*(from|to|cc)\s*:\s*(.+)$/i);
    if (!m) continue;
    for (const a of m[2]!.match(EMAIL) ?? []) add(a.toLowerCase());
  }
  return found.slice(0, MAX_ADDRESSES);
}
