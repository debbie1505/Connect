import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Empty, SkeletonRows } from "@/components/ui";
import { gaps } from "@/lib/company-coverage";
import { GrowHeader } from "../grow-header";
import { loadCoverage } from "../company-coverage-data";
import { AddCompany } from "./add-company";

export const metadata: Metadata = { title: "Companies · Grow · Conexus" };

export default function CompaniesPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="companies" />
      <p className="text-[0.9375rem] text-muted">
        The companies you want a way into. For each one: who you already know there, who you&apos;re reaching, and which roles you
        don&apos;t know anyone in yet.
      </p>
      <div className="card overflow-hidden">
        <Suspense fallback={<SkeletonRows rows={3} />}>
          <CompanyList />
        </Suspense>
      </div>
      <section aria-labelledby="add-company" className="card p-6">
        <h2 id="add-company" className="section-title">
          Add a company
        </h2>
        <div className="mt-4">
          <AddCompany />
        </div>
      </section>
    </div>
  );
}

async function CompanyList() {
  const rows = await loadCoverage();
  if (!rows.length) return <Empty>Add the companies you want to work at or partner with. Conexus shows who you know at each.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ company: c, known, reaching }) => {
        const missing = gaps([...known, ...reaching].map((p) => p.role));
        return (
          <li key={c.id}>
            <Link href={`/grow/companies/${c.id}`} className="flex gap-4 px-6 py-5 hover:bg-bg focus-visible:bg-bg">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                <Building2 className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-muted">
                  {known.length ? `You know ${known.length}` : "You don't know anyone there yet"}
                  {reaching.length > 0 && ` · reaching ${reaching.length}`}
                </p>
                {missing.length > 0 && (
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {missing.map((g) => (
                      <span key={g.group} className="badge bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/30">
                        {g.gap}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
