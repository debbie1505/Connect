"use client";

import { Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { NAV, navItemClass, navLinkClass } from "./nav-config";

export function NavLinks() {
  const pathname = usePathname();
  return NAV.map(({ href, label, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`${navLinkClass} ${active ? "bg-card text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-muted hover:bg-subtle hover:text-ink"}`}
      >
        <Icon aria-hidden className={`size-[1.125rem] ${active ? "text-accent" : ""}`} strokeWidth={2} />
        {label}
      </Link>
    );
  });
}

/** Settings, in the sidebar's footer. Marked as the current page like the main links. */
export function SettingsLink() {
  const active = usePathname().startsWith("/settings");
  return (
    <Link
      href="/settings"
      aria-current={active ? "page" : undefined}
      className={`${navItemClass} max-lg:px-2.5 ${active ? "bg-card text-ink shadow-[var(--shadow-card)] ring-1 ring-line" : "text-muted hover:bg-subtle hover:text-ink"}`}
    >
      <Settings aria-hidden className={`size-[1.125rem] ${active ? "text-accent" : ""}`} />
      <span className="max-lg:sr-only">Settings</span>
    </Link>
  );
}

/**
 * Two keyboard shortcuts, ignored while typing in a field:
 *   n  add something new (on Grow: someone to meet; on Contacts: a contact; elsewhere: Quick add)
 *   /  search contacts (focuses the search box when it's on the page)
 */
export function Shortcuts() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "n") {
        e.preventDefault();
        router.push(pathname.startsWith("/grow") ? "/grow/add" : pathname.startsWith("/contacts") ? "/contacts/new" : "/today/add");
      } else if (e.key === "/") {
        e.preventDefault();
        const box = document.getElementById("q");
        if (box) box.focus();
        else router.push("/contacts?focus=search");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, pathname]);
  return null;
}
