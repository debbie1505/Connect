import Link from "next/link";

/** The Connect wordmark: condensed caps, set in whatever colour surrounds it. No mark yet. */
export function Wordmark({ href = "/today", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`display text-[26px] leading-none ${className}`}>
      Connect
    </Link>
  );
}
