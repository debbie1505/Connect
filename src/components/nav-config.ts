import { CalendarCheck, Users } from "lucide-react";

// Shared by the server layout and the client NavLinks. Must not live in a "use client" module:
// plain values exported from one reach server components as client references, not values.
export const NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/contacts", label: "Contacts", icon: Users },
  // Later: { href: "/pipeline", label: "Pipeline" }, { href: "/grow", label: "Grow" },
] as const;

export const navItemClass = "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors";
