import { CalendarCheck, Sprout, Users } from "lucide-react";

// Shared by the server layout and the client NavLinks. Must not live in a "use client" module:
// plain values exported from one reach server components as client references, not values.
export const NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/grow", label: "Grow", icon: Sprout },
  // Later: { href: "/pipeline", label: "Pipeline" },
] as const;

export const navItemClass = "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors";

/** Nav links only: on phones the top bar drops the icons so all the labels fit at 320px. */
export const navLinkClass = `${navItemClass} max-sm:px-2 max-sm:[&>svg]:hidden`;
