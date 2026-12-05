import type { Metadata } from "next";
import { Suspense } from "react";
import { QuickAdd } from "./quick-add";
import { DueAsks, GettingStarted, Greeting, Outreach, Recent, Reconnect, Section, SkeletonRows } from "./sections";

export const metadata: Metadata = { title: "Today · Connect" };

// Pattern for every page in the app: the layout of the page (headings, forms) is static and renders
// instantly; each piece that reads the user's data streams into its own <Suspense> boundary.
// The layout's boundary isn't enough: on client navigation only the page re-renders, below it.
export default function TodayPage() {
  return (
    <div className="space-y-10">
      <header>
        <Suspense
          fallback={
            <>
              <h1 className="display text-[2.75rem] leading-none">Today</h1>
              <p className="mt-2 text-muted">&nbsp;</p>
            </>
          }
        >
          <Greeting />
        </Suspense>
      </header>

      <Suspense fallback={null}>
        <GettingStarted />
      </Suspense>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <div className="space-y-12">
          <Section title="Due today" hint="Asks to send and follow-ups on the clock.">
            <Suspense fallback={<SkeletonRows rows={3} />}>
              <DueAsks />
            </Suspense>
          </Section>
          <Section title="Recent activity">
            <Suspense fallback={<SkeletonRows rows={3} />}>
              <Recent />
            </Suspense>
          </Section>
        </div>

        <aside className="space-y-12" aria-label="Outreach, reconnect and quick add">
          <Section title="Today's outreach" hint="Requests and messages you sent.">
            <Suspense fallback={<SkeletonRows rows={3} />}>
              <Outreach />
            </Suspense>
          </Section>
          <Section title="Reconnect" hint="People you planned to keep in touch with.">
            <Suspense fallback={<SkeletonRows />}>
              <Reconnect />
            </Suspense>
          </Section>
          <Section title="Quick add" hint="Met someone? Save them now.">
            <QuickAdd />
          </Section>
        </aside>
      </div>
    </div>
  );
}
