import Link from "next/link";

/** The Conexus logo: a simple mark of two linked nodes plus the name. */
export function Wordmark({ href = "/today", className = "", compact = false }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 rounded-lg text-[17px] font-semibold tracking-tight ${className}`}>
      <LogoMark />
      <span className={compact ? "max-sm:sr-only" : ""}>Conexus</span>
    </Link>
  );
}

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="6" fill="var(--color-accent)" />
      <circle cx="8.5" cy="12" r="3" fill="none" stroke="#fff" strokeWidth="2" />
      <circle cx="15.5" cy="12" r="3" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
