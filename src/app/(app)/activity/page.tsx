import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, SkeletonRows } from "@/components/ui";
import { Recent } from "../today/sections";

export const metadata: Metadata = { title: "Activity · Conexus" };

const PER_PAGE = 50;

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <div className="space-y-8">
      <PageHeader title="Activity" description="Everything you've logged, newest first." />
      <div className="card overflow-hidden">
        <Suspense fallback={<SkeletonRows rows={6} />}>
          <ActivityList searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function ActivityList({ searchParams }: Pick<PageProps<"/activity">, "searchParams">) {
  const sp = await searchParams;
  const page = Math.max(1, Math.min(1000, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  return <Recent limit={PER_PAGE} page={page} />;
}
