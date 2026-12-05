import { ArrowLeft, ArrowRight } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Search, Upload } from "lucide-react";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { inputClass } from "@/components/form";
import { Avatar, PageHeader, Tabs } from "@/components/ui";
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
    <div className="space-y-8">
      <PageHeader
        title="Contacts"
        description="Everyone in your network, and when you last talked."
        actions={
          <>
            <Link href="/contacts/import" className="btn btn-ghost btn-lg">
              <Upload aria-hidden className="size-4" />
              Import
            </Link>
            <Link href="/contacts/new" className="btn btn-primary btn-lg">
              <Plus aria-hidden className="size-4" />
              Add contact
            </Link>
          </>
        }
      />

      <Suspense fallback={<FilterBar query={DEFAULT_QUERY} />}>
        <FilterBarFromUrl searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<ListSkeleton />}>
        <ContactList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const DEFAULT_QUERY: Query = { q: "", filter: "all", sort: "name", page: 1 };

/** The list URL for a query, leaving out defaults so links stay short. */
function listHref(query: Query, page = 1) {
  const p = new URLSearchParams();
  if (query.q) p.set("q", query.q);
  if (query.filter !== "all") p.set("filter", query.filter);
  if (query.sort !== "name") p.set("sort", query.sort);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `/contacts?${s}` : "/contacts";
}

// ─── Filters and search (plain links and a GET form: the URL is the state, so results are linkable and Back works) ───

async function FilterBarFromUrl({ searchParams }: Pick<PageProps<"/contacts">, "searchParams">) {
  const sp = await searchParams;
  return <FilterBar query={readQuery(sp)} focusSearch={sp.focus === "search"} />;
}

function FilterBar({ query, focusSearch = false }: { query: Query; focusSearch?: boolean }) {
  return (
    <div className="space-y-6">
      <Tabs
        label="Show"
        items={(Object.keys(FILTERS) as Filter[]).map((f) => ({
          href: listHref({ ...query, filter: f }),
          label: FILTERS[f],
          current: query.filter === f,
        }))}
      />
      <form role="search" className="flex flex-wrap items-end gap-3" key={`${query.q}|${query.filter}|${query.sort}`}>
        {query.filter !== "all" && <input type="hidden" name="filter" value={query.filter} />}
        <div className="flex min-w-60 flex-1 flex-col gap-1.5">
          <label htmlFor="q" className="label">
            Search
          </label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input id="q" name="q" type="search" autoFocus={focusSearch} defaultValue={query.q} placeholder="Name, company or role" className={`${inputClass} pl-10`} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sort" className="label">
            Sort by
          </label>
          <AutoSubmitSelect id="sort" name="sort" defaultValue={query.sort} className={inputClass}>
            {Object.entries(SORTS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </AutoSubmitSelect>
        </div>
        <button className="btn btn-lg">Search</button>
      </form>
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
    return <p className="rounded-lg border border-danger/20 bg-danger-soft p-4 text-sm text-danger-ink">Couldn&apos;t load contacts. Refresh to try again.</p>;
  }

  const total = count ?? 0;
  if (!data?.length) return <EmptyState query={query} />;

  const dayOf = (iso: string): Day => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));
  const pageHref = (page: number) => listHref(query, page);

  return (
    <div>
      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {total === 1 ? "1 contact" : `${total.toLocaleString()} contacts`}
        {total > PAGE_SIZE && ` · showing ${from + 1}–${from + data.length}`}
      </p>
      <ul className="card divide-y divide-line overflow-hidden">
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
              <Link href={`/contacts/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 hover:bg-subtle">
                <Avatar name={c.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{c.full_name}</p>
                  <p className="truncate text-sm text-muted">{[c.role, c.company].filter(Boolean).join(" at ") || " "}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm max-sm:basis-full max-sm:pl-14">
                  {c.tags.slice(0, 3).map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                  {openAsks > 0 && (
                    <span className="badge bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
                      {openAsks} open ask{openAsks > 1 ? "s" : ""}
                    </span>
                  )}
                  {reconnectDue && (
                    <span className="badge bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/30">
                      Reconnect {describeDue(c.next_touch_on!, today).toLowerCase()}
                    </span>
                  )}
                  <span className="tabular text-muted sm:w-40 sm:text-right">{touch}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {total > PAGE_SIZE && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
          {query.page > 1 ? (
            <Link href={pageHref(query.page - 1)} className="link">
              <ArrowLeft /> Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {query.page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          {from + data.length < total ? (
            <Link href={pageHref(query.page + 1)} className="link">
              Next <ArrowRight />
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
      <p className="card p-8 text-center text-sm text-muted">
        No contacts match. <Link href="/contacts" className="link">Clear the search</Link>
      </p>
    );
  }
  return (
    <div className="card p-10 text-center">
      <p className="font-medium">Your network starts here</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">
        Import your LinkedIn connections in one go, or add the people you talk to one at a time.
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <Link href="/contacts/import" className="btn btn-primary">
          Import from LinkedIn
        </Link>
        <Link href="/contacts/new" className="btn">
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
        <div key={i} className="h-[4.5rem] animate-pulse rounded-lg bg-subtle" />
      ))}
    </div>
  );
}
