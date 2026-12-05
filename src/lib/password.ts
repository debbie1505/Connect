/**
 * Password policy, shared by the browser (live checklist) and the server (enforcement).
 *
 * Based on NIST SP 800-63B and OWASP guidance, tightened at the product owner's request:
 * - Length is the strongest factor, so the minimum is 12.
 * - Character classes are required. The symbol set matches Supabase's "lowercase, uppercase,
 *   digits and symbols" setting exactly, so the app and the auth server never disagree.
 * - Passwords are checked against known breaches (see pwned.ts, server only).
 * - No predictable patterns (aaa, 1234, qwerty) and nothing from the user's own name or email.
 * - Max 72 bytes: Supabase hashes with bcrypt, which silently ignores everything after byte 72.
 * - No forced rotation and no password hints (NIST advises against both).
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;

// Supabase's accepted symbols: !@#$%^&*()_+-=[]{};'\:"|<>?,./`~
const SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

const BANNED_WORDS = ["password", "passw0rd", "connect", "conexus", "letmein", "welcome", "admin", "qwerty", "iloveyou"];
const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];
const SEQUENCES = ["abcdefghijklmnopqrstuvwxyz", "0123456789", ...KEYBOARD_ROWS];

export type PasswordContext = { email?: string; name?: string };

export type PasswordRule = {
  id: string;
  label: string;
  /** Only list this rule in the checklist when it fails (keeps the checklist short). */
  quiet?: boolean;
  test: (password: string, ctx: PasswordContext) => boolean;
};

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (pw) => [...pw].length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "max",
    label: "No more than 72 characters",
    quiet: true,
    test: (pw) => new TextEncoder().encode(pw).length <= PASSWORD_MAX_BYTES,
  },
  { id: "lower", label: "A lowercase letter (a–z)", test: (pw) => /[a-z]/.test(pw) },
  { id: "upper", label: "An uppercase letter (A–Z)", test: (pw) => /[A-Z]/.test(pw) },
  { id: "digit", label: "A number (0–9)", test: (pw) => /[0-9]/.test(pw) },
  {
    id: "symbol",
    label: "A symbol, like ! @ # $ % or ?",
    test: (pw) => [...pw].some((c) => SYMBOLS.includes(c)),
  },
  {
    id: "repeat",
    label: "No character three times in a row (aaa, 111)",
    test: (pw) => !/(.)\1\1/u.test(pw),
  },
  {
    id: "sequence",
    label: "No runs like 1234, abcd or qwerty",
    test: (pw) => !hasSequence(pw),
  },
  {
    id: "personal",
    label: "Doesn't contain your name, email, or words like “password”",
    test: (pw, ctx) => !containsPersonalOrBanned(pw, ctx),
  },
];

export type PasswordCheck = { ok: boolean; failed: PasswordRule[] };

export function checkPassword(password: string, ctx: PasswordContext = {}): PasswordCheck {
  const failed = PASSWORD_RULES.filter((rule) => !rule.test(password, ctx));
  return { ok: failed.length === 0, failed };
}

/** Any 4-character run, forwards or backwards, from the alphabet, digits or a keyboard row. */
function hasSequence(password: string): boolean {
  const pw = password.toLowerCase();
  for (const seq of SEQUENCES) {
    const both = [seq, [...seq].reverse().join("")];
    for (const s of both) {
      for (let i = 0; i + 4 <= s.length; i++) {
        if (pw.includes(s.slice(i, i + 4))) return true;
      }
    }
  }
  return false;
}

function containsPersonalOrBanned(password: string, ctx: PasswordContext): boolean {
  const pw = password.toLowerCase();
  const tokens = new Set<string>(BANNED_WORDS);

  const local = ctx.email?.split("@")[0]?.toLowerCase();
  if (local) {
    if (local.length >= 3) tokens.add(local);
    // "taiwo.omoya16" → "taiwo", "omoya16", "omoya"
    for (const part of local.split(/[^a-z0-9]+/)) {
      if (part.length >= 3) tokens.add(part);
      const letters = part.replace(/[0-9]+/g, "");
      if (letters.length >= 3) tokens.add(letters);
    }
  }
  for (const part of ctx.name?.toLowerCase().split(/\s+/) ?? []) {
    if (part.length >= 3) tokens.add(part);
  }

  return [...tokens].some((t) => pw.includes(t));
}
