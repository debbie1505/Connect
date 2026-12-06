import Link from "next/link";
import type { ReactNode } from "react";
import { BlockMotion } from "./motion";

// Shared building blocks for app pages: page headers, tabs, section cards, empty states, skeletons, avatars.
// Layout rule: one job per page. When a page grows a second job, it becomes a tab, not another card.

/** The top of every app page: a large title, one line of context, and the page's main action. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {description && <p className="mt-2 text-base text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}

export type TabItem = { href: string; label: string; count?: number | null; current: boolean };

/** Views within one page, as links: the URL is the state, so Back works and every view has an address. */
export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  return (
    // On phones a long row of tabs scrolls sideways; the fade on the right edge says there's more.
    <nav
      aria-label={label}
      className={`-mx-1 overflow-x-auto border-b border-line ${items.length > 3 ? "max-sm:[mask-image:linear-gradient(to_right,black_80%,transparent)]" : ""}`}
    >
      <ul className="flex gap-1 px-1">
        {items.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              aria-current={t.current ? "page" : undefined}
              className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 pt-1 text-[0.9375rem] font-medium transition-colors ${
                t.current ? "border-accent text-ink" : "border-transparent text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              {t.label}
              {t.count != null && t.count > 0 && (
                <span className={`tabular rounded-full px-2 py-0.5 text-xs ${t.current ? "bg-accent-soft text-accent-ink" : "bg-subtle text-muted"}`}>
                  {t.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Section({
  title,
  hint,
  action,
  children,
  flush = false,
  id,
}: {
  title: string;
  /** Anchor for links into the page, like /settings#email. */
  id?: string;
  hint?: string;
  /** A small control on the right of the header, like "See all". */
  action?: ReactNode;
  children: ReactNode;
  /** Lists run edge to edge; everything else gets padding. */
  flush?: boolean;
}) {
  // With an anchor id, the heading's id is derived from it: from the title alone they can collide
  // ("Gmail" and id="gmail"), and a duplicate id breaks both the anchor link and aria-labelledby.
  const headingId = id ? `${id}-title` : slug(title);
  // BlockMotion: when rows leave or return, the card's height and everything below it move with them.
  return (
    <BlockMotion>
      <section id={id} aria-labelledby={headingId} className="card scroll-mt-6 overflow-hidden">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 id={headingId} tabIndex={-1} className="section-title">
              {title}
            </h2>
            {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
          </div>
          {action}
        </header>
        <div className={flush ? "" : "p-6"}>{children}</div>
      </section>
    </BlockMotion>
  );
}

export function SkeletonRows({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-3 p-6">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-subtle" />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-6 py-12 text-center text-[0.9375rem] text-muted">{children}</p>;
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-ink">
      {initials || "?"}
    </span>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");

/** A keep-in-touch date that has come: amber, like every "due" state. Used on Today and Contacts. */
export function ReconnectBadge({ label }: { label: string }) {
  return <span className="badge bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/30">{label}</span>;
}

/** When an ask is due: red when overdue, indigo when it hasn't been sent yet, amber when a follow-up is due. */
export function DueBadge({ overdue, planned, label }: { overdue: boolean; planned: boolean; label: string }) {
  const tone = overdue
    ? "bg-danger-soft text-danger-ink ring-danger/20"
    : planned
      ? "bg-accent-soft text-accent-ink ring-accent/20"
      : "bg-warn-soft text-warn-ink ring-warn/30";
  return <span className={`badge ring-1 ring-inset ${tone}`}>{label}</span>;
}
