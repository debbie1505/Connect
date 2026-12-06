import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonRows } from "@/components/ui";
import { GrowHeader } from "./grow-header";
import { QueuedTargets } from "./queue";
import { PaceNote } from "./pace-note";

export const metadata: Metadata = { title: "Grow · Conexus" };

// Each Grow view is its own page with one list. Same pattern as every app page: static layout,
// and each data read in its own <Suspense>.
export default function GrowPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="queue" />
      <p className="text-[0.9375rem] text-muted">Send a request, then mark it here. It counts toward today&apos;s outreach.</p>
      <Suspense fallback={null}>
        <PaceNote />
      </Suspense>
      <div className="card overflow-hidden">
        <Suspense fallback={<SkeletonRows rows={3} />}>
          <QueuedTargets />
        </Suspense>
      </div>
    </div>
  );
}
