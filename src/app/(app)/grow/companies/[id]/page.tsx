import { Briefcase, ExternalLink, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "@/components/icons";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, SkeletonRows } from "@/components/ui";
import { VillageCompanyCheck } from "@/components/village";
import { gaps, KEY_GROUPS, linkedInPeopleSearch, ROLE_GROUP_LABEL, roleGroup, type RoleGroup } from "@/lib/company-coverage";
import { inputClass } from "@/components/form";
import { removeCompany } from "../../company-actions";
import { loadCoverage, type Person } from "../../company-coverage-data";

export const metadata: Metadata = { title: "Company · Grow · Conexus" };

const UUID = /^[0-9a-f-]{36}$/;

export default function CompanyPage({ params }: PageProps<"/grow/companies/[id]">) {
  return (
    <div className="space-y-8">
      <Link href="/grow/companies" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Companies
      </Link>
      <Suspense fallback={<SkeletonRows rows={4} />}>
        <Company params={params} />
      </Suspense>
    </div>
  );
}

const STATUS_LABEL = { queued: "To reach", requested: "Request sent", connected: "Connected" } as const;
const GROUP_ORDER: RoleGroup[] = ["recruiting", "engineering", "leadership", "other"];

async function Company({ params }: Pick<PageProps<"/grow/companies/[id]">, "params">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [row] = await loadCoverage(id);
  if (!row) notFound();
  const { company: c, known, reaching } = row;
  const missing = gaps([...known, ...reaching].map((p) => p.role));
  const addHref = `/grow/add?${new URLSearchParams({ company: c.name, ...(c.domain ? { company_domain: c.domain } : {}) })}`;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{c.name}</h1>
          {c.domain && (
            <a href={`https://${c.domain}`} target="_blank" rel="noopener noreferrer" className="link text-sm">
              {c.domain} <ExternalLink aria-hidden className="inline size-3.5" />
              <span className="sr-only"> (new tab)</span>
            </a>
          )}
          {c.why && <p className="mt-2 max-w-prose text-[0.9375rem]">{c.why}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/today/job?${new URLSearchParams({ company: c.name })}`} className="btn">
            <Briefcase aria-hidden className="size-4" />
            Start from a job here
          </Link>
          <Link href={addHref} className="btn btn-primary">
            <Plus aria-hidden className="size-4" />
            Add someone here
          </Link>
        </div>
      </div>

      <section aria-labelledby="known" className="card overflow-hidden">
        <div className="border-b border-line px-6 py-4">
          <h2 id="known" className="section-title">
            Who you know at {c.name}
          </h2>
          <p className="text-sm text-muted">
            {known.length ? "Ask one of them for a referral or an intro: start from a job, or open their page." : "No one yet. Find people to reach below."}
          </p>
        </div>
        {known.length > 0 && <Grouped people={known} />}
      </section>

      {c.domain && (
        <Suspense fallback={null}>
          <VillageCompanyCheck domain={c.domain} company={c.name} />
        </Suspense>
      )}

      {reaching.length > 0 && (
        <section aria-labelledby="reaching" className="card overflow-hidden">
          <h2 id="reaching" className="section-title border-b border-line px-6 py-4">
            Who you&apos;re reaching
          </h2>
          <ul className="divide-y divide-line">
            {reaching.map((t) => (
              <li key={t.id} className="flex items-center gap-4 px-6 py-4">
                <Avatar name={t.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.full_name}</p>
                  {t.role && <p className="text-sm text-muted">{t.role}</p>}
                </div>
                <Link href={t.status === "requested" ? "/grow/sent" : "/grow"} className="badge bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
                  {STATUS_LABEL[t.status]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="find" className="card p-6">
        <h2 id="find" className="section-title">
          Find people to reach
        </h2>
        <p className="mt-1 text-sm text-muted">
          Opens a LinkedIn search in a new tab. When you find someone, copy their profile link and{" "}
          <Link href={addHref} className="link">
            add them here
          </Link>
          .
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {KEY_GROUPS.map((g) => {
            const gap = missing.some((m) => m.group === g.group);
            return (
              <li key={g.group}>
                <a
                  href={linkedInPeopleSearch(`${c.name} ${g.search}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  <Search aria-hidden className="size-4" />
                  {ROLE_GROUP_LABEL[g.group]}
                  {gap && <span className="badge bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/30">no one yet</span>}
                  <span className="sr-only"> on LinkedIn, new tab</span>
                </a>
              </li>
            );
          })}
        </ul>
        {/* A plain GET form to LinkedIn's own search: the browser goes there, Conexus sees nothing. */}
        <form action="https://www.linkedin.com/search/results/people/" method="get" target="_blank" className="mt-4 flex flex-wrap items-end gap-2">
          <div className="flex min-w-60 flex-1 flex-col gap-1.5">
            <label htmlFor="li-keywords" className="label">
              Or search for
            </label>
            <input id="li-keywords" name="keywords" defaultValue={`${c.name} `} maxLength={200} className={inputClass} />
            <p className="text-sm text-muted">Try your school (&ldquo;{c.name} RIT&rdquo;), a team, or a role.</p>
          </div>
          <button type="submit" className="btn mb-7">
            Search LinkedIn
          </button>
        </form>
      </section>

      <RowForm action={removeCompany} motion={false}>
        <input type="hidden" name="id" value={c.id} />
        <SubmitButton pendingLabel="Removing…" className="btn btn-ghost -ml-3">
          Remove {c.name} from your companies
        </SubmitButton>
      </RowForm>
    </>
  );
}

function Grouped({ people }: { people: Person[] }) {
  return (
    <div className="divide-y divide-line">
      {GROUP_ORDER.map((g) => {
        const list = people.filter((p) => roleGroup(p.role) === g);
        if (!list.length) return null;
        return (
          <div key={g}>
            <h3 className="bg-bg px-6 py-2 text-sm font-medium text-muted">
              {ROLE_GROUP_LABEL[g]} · {list.length}
            </h3>
            <ul className="divide-y divide-line">
              {list.map((p) => (
                <li key={p.id} className="flex items-center gap-4 px-6 py-3">
                  <Avatar name={p.full_name} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/contacts/${p.id}`} className="font-medium hover:underline">
                      {p.full_name}
                    </Link>
                    {p.role && <p className="text-sm text-muted">{p.role}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
