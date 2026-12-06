import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonRows } from "@/components/ui";
import { GrowHeader } from "../grow-header";
import { NewConnections } from "../followups";
import { ConnectedTargets } from "../queue";

export const metadata: Metadata = { title: "Connected · Grow · Conexus" };

export default function ConnectedPage() {
  return (
    <div className="space-y-8">
      <GrowHeader current="connected" />
      <section aria-labelledby="new-connections" className="space-y-3">
        <div>
          <h2 id="new-connections" className="section-title">
            New connections
          </h2>
          <p className="text-[0.9375rem] text-muted">
            Accepted in the last month. Thank them, then invite them to a short chat, so the connection turns into a conversation.
          </p>
        </div>
        <div className="card overflow-hidden">
          <Suspense fallback={<SkeletonRows rows={3} />}>
            <NewConnections />
          </Suspense>
        </div>
      </section>
      <section aria-labelledby="all-connected" className="space-y-3">
        <div>
          <h2 id="all-connected" className="section-title">
            Everyone who accepted
          </h2>
          <p className="text-[0.9375rem] text-muted">Each one is now a contact.</p>
        </div>
        <div className="card overflow-hidden">
          <Suspense fallback={<SkeletonRows rows={3} />}>
            <ConnectedTargets />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
