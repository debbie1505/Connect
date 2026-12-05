import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass } from "@/components/form";
import { describeAgo, describeDue, type Day } from "@/lib/dates";
import { sanitizeSearch } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

export const metadata: Metadata = { title: "Contacts · Connect" };

const PAGE_SIZE = 50;

const FILTERS = {
  all: "Everyone",
  reconnect: "Due to reconnect",
  asks: "Has an open ask",
  linkedin: "Imported from LinkedIn",
} as const;

const SORTS = {
  name: "Name",
  recent: "Recently in touch",
  added: "Recently added",
  company: "Company",
} as const;

type Filter = keyof typeof FILTERS;
type Sort = keyof typeof SORTS;
type Query = { q: string; filter: Filter; sort: Sort; page: number };

function readQuery(sp: Record<string, string | string[] | undefined>): Query {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const filter = one("filter") in FILTERS ? (one("filter") as Filter) : "all";
  const sort = one("sort") in SORTS ? (one("sort") as Sort) : "name";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one("page"), 10) || 1));
  return { q: sanitizeSearch(one("q")), filter, sort, page };
}

export default function ContactsPage({ searchParams }: PageProps<"/contacts">) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Contacts</h1>
        <div className="flex gap-3">
          <Link
            href="/contacts/import"
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Import from LinkedIn
          </Link>
          <Link href="/contacts/new" className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500">
            Add contact
          </Link>
        </div>
      </header>

      <Suspense fallback={<SearchBar query={{ q: "", filter: "all", sort: "name", page: 1 }} />}>
        <SearchBarFromUrl searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<ListSkeleton />}>
        <ContactList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// ─── Search bar (a plain GET form: the URL is the state, so results are linkable and Back works) ───

async function SearchBarFromUrl({ searchParams }: Pick<PageProps<"/contacts">, "searchParams">) {
  return <SearchBar query={readQuery(await searchParams)} />;
}

function SearchBar({ query }: { query: Query }) {
  return (
    <form role="search" className="flex flex-wrap items-end gap-3" key={`${query.q}|${query.filter}|${query.sort}`}>
      <div className="flex min-w-56 flex-1 flex-col gap-1">
        <label htmlFor="q" className="text-sm font-medium">
          Search
        </label>
        <input id="q" name="q" type="search" defaultValue={query.q} placeholder="Name, company or role" className={inputClass} />
      </div>
      <Select name="filter" label="Show" value={query.filter} options={FILTERS} />
      <Select name="sort" label="Sort by" value={query.sort} options={SORTS} />
      <button className="rounded-md border border-black/15 px-3 py-2 text-sm hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10">
        Apply
      </button>
    </form>
  );
}

function Select({ name, label, value, options }: { name: string; label: string; value: string; options: Record<string, string> }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <select id={name} name={name} defaultValue={value} className={`${inputClass} py-2`}>
        {Object.entries(options).map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── Results ──────────────────────────────────────────────────────────────────

type Row = {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  tags: string[];
  source: string;
  connected_on: string | null;
  last_touch_at: string | null;
  next_touch_on: string | null;
  asks: { id: string; closed_at: string | null }[];
};

async function ContactList({ searchParams }: Pick<PageProps<"/contacts">, "searchParams">) {
  const query = readQuery(await searchParams);
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);

  // "!inner" turns the embedded asks into a filter: only contacts that have a matching ask.
  const select = `id, full_name, company, role, tags, source, connected_on, last_touch_at, next_touch_on, ${
    query.filter === "asks" ? "asks!inner(id, closed_at)" : "asks(id, closed_at)"
  }`;
  let req = supabase.from("contacts").select(select, { count: "exact" });

  if (query.q) {
    // sanitizeSearch removed every character that means something in PostgREST's or=(…) syntax.
    req = req.or(`full_name.ilike.*${query.q}*,company.ilike.*${query.q}*,role.ilike.*${query.q}*`);
  }
  if (query.filter === "reconnect") req = req.lte("next_touch_on", today);
  if (query.filter === "linkedin") req = req.eq("source", "linkedin");
  if (query.filter === "asks") req = req.is("asks.closed_at", null);

  if (query.sort === "recent") req = req.order("last_touch_at", { ascending: false, nullsFirst: false });
  if (query.sort === "added") req = req.order("created_at", { ascending: false });
  if (query.sort === "company") req = req.order("company", { ascending: true, nullsFirst: false });
  req = req.order("full_name").order("id"); // stable tiebreakers so pages never overlap

  const from = (query.page - 1) * PAGE_SIZE;
  const { data, count, error } = await req.range(from, from + PAGE_SIZE - 1).returns<Row[]>();

  if (error) {
    return <p className="rounded-md bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950 dark:text-red-100">Couldn&apos;t load contacts. Refresh to try again.</p>;
  }

  const total = count ?? 0;
  if (!data?.length) return <EmptyState query={query} />;

  const dayOf = (iso: string): Day => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));
  const pageHref = (page: number) => {
    const p = new URLSearchParams();
    if (query.q) p.set("q", query.q);
    if (query.filter !== "all") p.set("filter", query.filter);
    if (query.sort !== "name") p.set("sort", query.sort);
    if (page > 1) p.set("page", String(page));
    const s = p.toString();
    return s ? `/contacts?${s}` : "/contacts";
  };

  return (
    <div>
      <p className="mb-3 text-sm opacity-60" aria-live="polite">
        {total === 1 ? "1 contact" : `${total.toLocaleString()} contacts`}
        {total > PAGE_SIZE && ` · showing ${from + 1}–${from + data.length}`}
      </p>
      <ul className="divide-y divide-black/10 rounded-xl border border-black/10 dark:divide-white/10 dark:border-white/10">
        {data.map((c) => {
          const openAsks = c.asks.filter((a) => !a.closed_at).length;
          const reconnectDue = c.next_touch_on && c.next_touch_on <= today;
          const touch = c.last_touch_at
            ? `In touch ${describeAgo(dayOf(c.last_touch_at), today)}`
            : c.connected_on
              ? `Connected ${describeAgo(c.connected_on, today)}`
              : "Not in touch yet";
          return (
            <li key={c.id}>
              <Link href={`/contacts/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-black/[0.03] dark:hover:bg-white/5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.full_name}</p>
                  <p className="truncate text-sm opacity-60">{[c.role, c.company].filter(Boolean).join(" at ") || " "}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {c.tags.slice(0, 3).map((t) => (
                    <span key={t} className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10">
                      {t}
                    </span>
                  ))}
                  {openAsks > 0 && (
                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-indigo-900 dark:bg-indigo-900 dark:text-indigo-100">
                      {openAsks} open ask{openAsks > 1 ? "s" : ""}
                    </span>
                  )}
                  {reconnectDue && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                      Reconnect {describeDue(c.next_touch_on!, today).toLowerCase()}
                    </span>
                  )}
                  <span className="w-36 text-right opacity-60">{touch}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {total > PAGE_SIZE && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          {query.page > 1 ? (
            <Link href={pageHref(query.page - 1)} className="text-indigo-600 hover:underline">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="opacity-60">
            Page {query.page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          {from + data.length < total ? (
            <Link href={pageHref(query.page + 1)} className="text-indigo-600 hover:underline">
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}

function EmptyState({ query }: { query: Query }) {
  if (query.q || query.filter !== "all") {
    return (
      <p className="rounded-xl border border-dashed border-black/15 p-8 text-center text-sm opacity-75 dark:border-white/20">
        No contacts match. <Link href="/contacts" className="text-indigo-600 hover:underline">Clear the search</Link>
      </p>
    );
  }
  return (
    <div className="rounded-xl border border-dashed border-black/15 p-10 text-center dark:border-white/20">
      <p className="font-medium">Your network starts here</p>
      <p className="mx-auto mt-1 max-w-md text-sm opacity-70">
        Import your LinkedIn connections in one go, or add the people you talk to one at a time.
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <Link href="/contacts/import" className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500">
          Import from LinkedIn
        </Link>
        <Link href="/contacts/new" className="rounded-md border border-black/15 px-3 py-1.5 text-sm hover:bg-black/5 dark:border-white/20">
          Add contact
        </Link>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div aria-hidden className="space-y-2">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-md bg-black/5 dark:bg-white/10" />
      ))}
    </div>
  );
}
