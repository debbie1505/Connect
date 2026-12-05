"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/contacts", label: "Contacts" },
  // Later: { href: "/pipeline", label: "Pipeline" }, { href: "/grow", label: "Grow" },
] as const;

export function NavLinks() {
  const pathname = usePathname();
  return NAV.map((item) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`text-sm ${active ? "font-medium" : "opacity-70 hover:opacity-100"}`}
      >
        {item.label}
      </Link>
    );
  });
}
