import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, SkeletonRows } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { RowForm } from "@/components/row-form";
import { VillageStatus } from "@/components/village";
import { fillAboutFromProfile, saveAboutYou } from "@/lib/ai/actions";
import { aiConfigured } from "@/lib/ai/claude";
import { createClient } from "@/lib/supabase/server";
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
      {aiConfigured() && (
        <Section
          title="About you"
          hint="AI drafts use this to say who you are. It's sent to Claude, Anthropic's AI, only when you ask for a draft."
        >
          <Suspense fallback={<SkeletonRows rows={2} />}>
            <AboutYouForm />
          </Suspense>
        </Section>
      )}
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

async function AboutYouForm() {
  const supabase = await createClient();
  const [{ data: profile }, village] = await Promise.all([
    supabase
      .from("profiles")
      .select("headline, blurb, about_autofill_status")
      .maybeSingle<{ headline: string | null; blurb: string | null; about_autofill_status: "filled" | "not_found" | null }>(),
    getVillageState(),
  ]);
  const canFill = village.kind === "ready";
  const filled = profile?.about_autofill_status === "filled";
  return (
    <div className="flex max-w-xl flex-col gap-5">
      {canFill ? (
        <RowForm action={fillAboutFromProfile} motion={false} className="flex flex-col gap-2 rounded-lg bg-subtle px-4 py-4">
          <label htmlFor="own-linkedin" className="label">
            Fill this in from your LinkedIn profile
          </label>
          <div className="flex gap-2 *:min-w-0">
            <input
              id="own-linkedin"
              name="linkedin_url"
              inputMode="url"
              required
              autoComplete="url"
              placeholder="linkedin.com/in/your-name"
              aria-describedby="own-linkedin-hint"
              className="field flex-1 bg-card"
            />
            <SubmitButton pendingLabel="Filling in…" className="btn shrink-0">
              Fill in
            </SubmitButton>
          </div>
          <p id="own-linkedin-hint" className="text-sm text-muted">
            {filled
              ? "Filled in from your profile. Edit anything below, or paste your link again to redo it. "
              : profile?.about_autofill_status === "not_found"
                ? "Village couldn't find that profile last time. Check the link, or write a few lines below. "
                : "Village looks up your profile, and Claude writes the two fields below from it. "}
            Uses 1 AI use. Sends your profile&apos;s headline, jobs and schools and your goals to Claude, Anthropic&apos;s AI, and replaces what&apos;s below.
          </p>
        </RowForm>
      ) : (
        !profile?.headline &&
        !profile?.blurb && (
          <p className="rounded-lg bg-subtle px-4 py-3 text-sm">
            Connect Village below to fill this in from your LinkedIn profile. Or write a few lines yourself.
          </p>
        )
      )}
      {/* key: after "Fill in", the fields show the new text (they're uncontrolled). */}
      <RowForm key={`${profile?.headline}|${profile?.blurb}`} action={saveAboutYou} motion={false} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="headline" className="label">
            Headline
          </label>
          <input
            id="headline"
            name="headline"
            maxLength={120}
            defaultValue={profile?.headline ?? ""}
            placeholder="e.g. Product designer at a fintech startup"
            className="field"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="blurb" className="label">
            A few lines about you
          </label>
          <textarea
            id="blurb"
            name="blurb"
            rows={4}
            maxLength={600}
            defaultValue={profile?.blurb ?? ""}
            aria-describedby="blurb-hint"
            placeholder="e.g. I design onboarding flows for B2B products. Looking for a senior role at a climate company."
            className="field"
          />
          <p id="blurb-hint" className="text-sm text-muted">
            What you do, what you&apos;re looking for, and anything a draft should know. Up to 600 characters.
          </p>
        </div>
        <div>
          <SubmitButton pendingLabel="Saving…" className="btn btn-lg">
            Save
          </SubmitButton>
        </div>
      </RowForm>
    </div>
  );
}
