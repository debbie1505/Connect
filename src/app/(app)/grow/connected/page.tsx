import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonRows } from "@/components/ui";
import { GrowHeader } from "../grow-header";
import { ConnectedTargets } from "../queue";

export const metadata: Metadata = { title: "Connected · Grow · Connect" };

export default function ConnectedPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="connected" />
      <p className="text-[0.9375rem] text-muted">People who accepted your requests. Each one is now a contact.</p>
      <div className="card overflow-hidden">
        <Suspense fallback={<SkeletonRows rows={3} />}>
          <ConnectedTargets />
        </Suspense>
      </div>
    </div>
  );
}
