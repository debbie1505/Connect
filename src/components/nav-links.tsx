"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, navItemClass } from "./nav-config";

export function NavLinks() {
  const pathname = usePathname();
  return NAV.map(({ href, label, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`${navItemClass} ${active ? "bg-card text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-muted hover:bg-subtle hover:text-ink"}`}
      >
        <Icon aria-hidden className={`size-4 ${active ? "text-accent" : ""}`} strokeWidth={2} />
        {label}
      </Link>
    );
  });
}
