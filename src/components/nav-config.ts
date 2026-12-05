import { CalendarCheck, History, Sprout, Users } from "lucide-react";

// Shared by the server layout and the client NavLinks. Must not live in a "use client" module:
// plain values exported from one reach server components as client references, not values.
export const NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/grow", label: "Grow", icon: Sprout },
  { href: "/activity", label: "Activity", icon: History },
  // Later: { href: "/pipeline", label: "Pipeline" },
] as const;

export const navItemClass = "flex items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] font-medium transition-colors";

/** Nav links only: on phones the top bar drops the icons so the labels fit at 320px. */
export const navLinkClass = `${navItemClass} max-sm:px-2 max-sm:text-sm max-sm:[&>svg]:hidden`;
