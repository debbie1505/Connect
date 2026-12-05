import { Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { inputClass } from "@/components/form";
import { sanitizeSearch } from "@/lib/schemas";
import { GrowHeader } from "../grow-header";
import { CompanyLookup } from "../queue";

export const metadata: Metadata = { title: "Find warm paths · Grow · Connect" };

export default function FindPage({ searchParams }: PageProps<"/grow/find">) {
  return (
    <div className="space-y-8">
      <GrowHeader current="find" />
      <div className="card p-6 sm:p-8">
        <h2 className="section-title">Who do I know at…</h2>
        <p className="mt-1 text-sm text-muted">
          Search your contacts by company. Enter the company&apos;s website, like stripe.com, to also search Village, your
          linked email, calendar and LinkedIn network.
        </p>
        <div className="mt-5">
          <Suspense fallback={<CompanyForm company="" />}>
            <CompanySearch searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function CompanySearch({ searchParams }: Pick<PageProps<"/grow/find">, "searchParams">) {
  const sp = await searchParams;
  const company = sanitizeSearch(typeof sp.company === "string" ? sp.company : "");
  return (
    <>
      <CompanyForm company={company} />
      {company && <CompanyLookup company={company} />}
    </>
  );
}

// A plain GET form: the URL is the state, so a lookup is linkable and Back works.
function CompanyForm({ company }: { company: string }) {
  return (
    <form role="search" className="flex max-w-xl gap-2" key={company}>
      <label htmlFor="company" className="sr-only">
        Company
      </label>
      <input id="company" name="company" defaultValue={company} placeholder="Stripe or stripe.com" className={inputClass} />
      <button className="btn btn-primary shrink-0">
        <Search aria-hidden className="size-4" />
        Search
      </button>
    </form>
  );
}
