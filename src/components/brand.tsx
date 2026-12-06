import Link from "next/link";

/** The Conexus logo: the mark plus the name. */
export function Wordmark({ href = "/today", className = "", compact = false }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 rounded-lg text-[17px] font-semibold tracking-tight ${className}`}>
      <LogoMark />
      <span className={compact ? "max-sm:sr-only" : ""}>Conexus</span>
    </Link>
  );
}

/**
 * The mark: a C (for Conexus) reaching out to a dot, the person you're connecting with. The C's
 * opening is wide and the dot set apart so that at tab size it still reads as a C, not a G.
 * The same shape is in src/app/icon.svg and apple-icon.png: change them together.
 */
const C_PATH = "M14.12 7.11A6.2 6.2 0 1 0 14.12 16.89";

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="6" fill="var(--color-accent)" />
      <path d={C_PATH} fill="none" stroke="#fff" strokeWidth="2.7" strokeLinecap="round" />
      <circle cx="18.6" cy="12" r="2.2" fill="#fff" />
    </svg>
  );
}
