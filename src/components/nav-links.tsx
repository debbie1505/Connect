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
        className={`relative flex h-full items-center text-[15px] font-semibold text-white ${active ? "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-white" : "hover:underline hover:decoration-2 hover:underline-offset-8"}`}
      >
        {item.label}
      </Link>
    );
  });
}
