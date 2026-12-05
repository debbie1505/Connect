import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonRows } from "@/components/ui";
import { GrowHeader } from "../grow-header";
import { RequestedTargets } from "../queue";

export const metadata: Metadata = { title: "Request sent · Grow · Connect" };

export default function SentPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="sent" />
      <p className="text-[0.9375rem] text-muted">Waiting for them to accept. When they do, they&apos;re saved as a contact.</p>
      <div className="card overflow-hidden">
        <Suspense fallback={<SkeletonRows rows={3} />}>
          <RequestedTargets />
        </Suspense>
      </div>
    </div>
  );
}
