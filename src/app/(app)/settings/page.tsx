import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, SkeletonRows } from "@/components/ui";
import { VillageStatus } from "@/components/village";
import { getVillageState } from "@/lib/village";
import { DailyGoalForm } from "../today/sections";

export const metadata: Metadata = { title: "Settings · Connect" };

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="space-y-10">
      <PageHeader title="Settings" description="Connected services and your account." />
      <Section title="Daily outreach goal" hint="How many connection requests and messages you aim to send each day. Today tracks it.">
        <Suspense fallback={<SkeletonRows rows={1} />}>
          <DailyGoalForm />
        </Suspense>
      </Section>
      <Suspense fallback={<SkeletonRows rows={2} />}>
        <VillageSection searchParams={searchParams} />
      </Suspense>
      <Section title="Account">
        <form action="/auth/signout" method="post">
          <button className="btn">
            <LogOut aria-hidden className="size-4" />
            Sign out
          </button>
        </form>
      </Section>
    </div>
  );
}

async function VillageSection({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const [sp, state] = await Promise.all([searchParams, getVillageState()]);
  if (state.kind === "off") return null;
  const result = typeof sp.village === "string" ? sp.village : undefined;
  return (
    <Section title="Village" hint="Warm intro paths from your real network: email, calendar and LinkedIn.">
      <div className="max-w-xl">
        <VillageStatus result={result} />
      </div>
    </Section>
  );
}
