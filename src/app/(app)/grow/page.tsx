import { Search } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { inputClass } from "@/components/form";
import { Section, SkeletonRows } from "@/components/ui";
import { VillageStatus } from "@/components/village";
import { sanitizeSearch } from "@/lib/schemas";
import { getVillageState, villageEnabled } from "@/lib/village";
import { AddTarget } from "./add-target";
import { CompanyLookup, ConnectedTargets, QueuedTargets, RequestedTargets } from "./queue";

export const metadata: Metadata = { title: "Grow · Connect" };

// Same pattern as every app page: static layout, and each data read in its own <Suspense>.
export default function GrowPage({ searchParams }: PageProps<"/grow">) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Grow your network</h1>
        <p className="mt-1 text-muted">People you want to meet, and who you already know who can introduce you.</p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Section title="To reach" hint="Send a request, then mark it here. It counts toward today's outreach." flush>
            <Suspense fallback={<SkeletonRows rows={3} />}>
              <QueuedTargets />
            </Suspense>
          </Section>
          <Section title="Request sent" hint="Waiting for them to accept." flush>
            <Suspense fallback={<SkeletonRows />}>
              <RequestedTargets />
            </Suspense>
          </Section>
          <Section title="Recently connected" flush>
            <Suspense fallback={<SkeletonRows />}>
              <ConnectedTargets />
            </Suspense>
          </Section>
        </div>

        <aside className="space-y-6" aria-label="Add someone and look up a company">
          <Section title="Add someone to meet" hint="Someone you'd like to know, and why.">
            <Suspense fallback={<AddTarget village={false} />}>
              <AddTargetWithVillage />
            </Suspense>
          </Section>
          <Section title="Who do I know at…" hint="Find warm paths into a company.">
            <Suspense fallback={<CompanyForm company="" />}>
              <CompanySearch searchParams={searchParams} />
            </Suspense>
          </Section>
          {villageEnabled && (
            <Section title="Village" hint="Warm intro paths from your whole network.">
              <Suspense fallback={<SkeletonRows rows={1} />}>
                <VillageFromUrl searchParams={searchParams} />
              </Suspense>
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
}

async function AddTargetWithVillage() {
  const state = await getVillageState();
  return <AddTarget village={state.kind === "ready"} />;
}

async function VillageFromUrl({ searchParams }: Pick<PageProps<"/grow">, "searchParams">) {
  const sp = await searchParams;
  return <VillageStatus result={typeof sp.village === "string" ? sp.village : undefined} />;
}

async function CompanySearch({ searchParams }: Pick<PageProps<"/grow">, "searchParams">) {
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
    <form role="search" className="flex gap-2" key={company}>
      <label htmlFor="company" className="sr-only">
        Company
      </label>
      <input id="company" name="company" defaultValue={company} placeholder="e.g. Stripe or stripe.com" className={inputClass} />
      <button className="btn btn-icon h-auto w-11 shrink-0" aria-label="Look up company">
        <Search aria-hidden className="size-4" />
      </button>
    </form>
  );
}
