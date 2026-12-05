import type { ReactNode } from "react";

// Shared building blocks for app pages: section cards, empty states, skeletons, avatars.

export function Section({
  title,
  hint,
  children,
  flush = false,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  /** Lists run edge to edge; everything else gets padding. */
  flush?: boolean;
}) {
  return (
    <section aria-labelledby={slug(title)} className="card overflow-hidden">
      <header className="border-b border-line px-5 py-4">
        <h2 id={slug(title)} className="section-title">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </header>
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function SkeletonRows({ rows = 2 }: { rows?: number }) {
  return (
    <div aria-hidden className="space-y-3 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-subtle" />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>;
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-ink">
      {initials || "?"}
    </span>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "-");

