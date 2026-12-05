import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Section, SkeletonRows } from "@/components/ui";
import { WhereToStart } from "./where-to-start";
import { AllDone, DueAsks, GettingStarted, Greeting, Outreach, OutreachSummary, Reconnect } from "./sections";

export const metadata: Metadata = { title: "Today · Connect" };

// Today answers one question: what do I do now? Deadlines first (asks that are due, then people to
// check in with), then today's outreach. Everything else lives on its own tab.
//
// Pattern for every page in the app: the layout of the page is static and renders instantly; each
// piece that reads the user's data streams into its own <Suspense> boundary.
export default function TodayPage() {
  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <Suspense fallback={<h1 className="page-title">Today</h1>}>
            <Greeting />
          </Suspense>
          <p className="mt-2 text-base text-muted">
            <Suspense fallback={<>&nbsp;</>}>
              <OutreachSummary />
            </Suspense>
          </p>
        </div>
        <Link href="/today/add" className="btn btn-lg">
          <Plus aria-hidden className="size-4" />
          Quick add
        </Link>
      </header>

      <Suspense fallback={null}>
        <GettingStarted />
      </Suspense>
      <Suspense fallback={null}>
        <AllDone />
      </Suspense>
      <Suspense fallback={null}>
        <WhereToStart />
      </Suspense>

      <Section title="Due today" hint="Asks to send and follow-ups that are due." flush>
        <Suspense fallback={<SkeletonRows rows={3} />}>
          <DueAsks />
        </Suspense>
      </Section>

      <Section title="Reconnect" hint="People you planned to keep in touch with." flush>
        <Suspense fallback={<SkeletonRows />}>
          <Reconnect />
        </Suspense>
      </Section>

      <Section title="Today's outreach" hint="Connection requests and messages you send count toward your daily goal." flush>
        <Suspense fallback={<SkeletonRows rows={2} />}>
          <Outreach />
        </Suspense>
      </Section>
    </div>
  );
}
