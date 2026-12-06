import { Download, LogOut, Plus } from "lucide-react";
import { DeleteAccount } from "@/components/delete-account";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, SkeletonRows } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { RowForm } from "@/components/row-form";
import { VillageStatus } from "@/components/village";
import { AboutFill } from "@/components/about-fill";
import { AboutFromExport } from "@/components/about-from-export";
import { saveAboutYou } from "@/lib/ai/actions";
import { aiConfigured } from "@/lib/ai/claude";
import { digestConfigured } from "@/lib/digest-send";
import { saveDigestSettings } from "@/lib/email-settings";
import { createClient } from "@/lib/supabase/server";
import { getVillageState } from "@/lib/village";
import { DailyGoalForm } from "../today/sections";
import { CopyField } from "@/components/copy-field";
import { inboundConfigured, inboundDomain } from "@/lib/inbound-receive";
import { logAddress } from "@/lib/inbound";
import { disconnectGmail, syncGmailNow } from "@/lib/gmail/actions";
import { MAX_GMAIL_ACCOUNTS } from "@/lib/gmail/sync";
import { googleConfigured } from "@/lib/gmail/google";
import { createAdminClient } from "@/lib/supabase/admin";
import { Alert } from "@/components/form";
import { describeAgo } from "@/lib/dates";
import { userNow } from "@/lib/user-day";

export const metadata: Metadata = { title: "Settings · Conexus" };

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="space-y-10">
      <PageHeader title="Settings" description="Connected services and your account." />
      <Section title="Daily outreach goal" hint="How many connection requests and messages you aim to send each day. Today tracks it.">
        <Suspense fallback={<SkeletonRows rows={1} />}>
          <DailyGoalForm />
        </Suspense>
      </Section>
      {digestConfigured() && (
        <Section id="email" title="Morning email" hint="One short email with the asks and check-ins due that day. Only on days something is due.">
          <Suspense fallback={<SkeletonRows rows={1} />}>
            <DigestForm />
          </Suspense>
        </Section>
      )}
      {inboundConfigured() && (
        <Section
          id="log-by-email"
          title="Log by email"
          hint="Email someone from your own inbox and Conexus logs it: it counts toward your daily goal and resets their check-in."
        >
          <Suspense fallback={<SkeletonRows rows={1} />}>
            <LogAddress />
          </Suspense>
        </Section>
      )}
      {googleConfigured() && (
        <Section
          id="gmail"
          title="Gmail"
          hint="Conexus reads who you email and when, and logs it on your contacts' timelines. No BCC, no typing."
        >
          <Suspense fallback={<SkeletonRows rows={1} />}>
            <GmailSection searchParams={searchParams} />
          </Suspense>
        </Section>
      )}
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
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">
            <form action="/auth/signout" method="post">
              <button className="btn">
                <LogOut aria-hidden className="size-4" />
                Sign out
              </button>
            </form>
            {/* A plain link: the browser downloads the file. */}
            <a href="/api/export" download className="btn">
              <Download aria-hidden className="size-4" />
              Download your data
            </a>
          </div>
          <DeleteAccount />
        </div>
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
  return (
    <div className="flex max-w-xl flex-col gap-5">
      {canFill ? <AboutFill status={profile?.about_autofill_status ?? null} /> : <AboutFromExport />}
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

const HOURS = Array.from({ length: 24 }, (_, h) => ({
  value: h,
  label: h === 0 ? "Midnight" : h === 12 ? "Noon" : h < 12 ? `${h}am` : `${h - 12}pm`,
}));

async function DigestForm() {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("digest_enabled, digest_hour, time_zone")
    .maybeSingle<{ digest_enabled: boolean; digest_hour: number; time_zone: string | null }>();
  const enabled = profile?.digest_enabled ?? true;
  return (
    <RowForm action={saveDigestSettings} motion={false} className="flex flex-col gap-4" key={`${enabled}-${profile?.digest_hour}`}>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="digest_enabled" defaultChecked={enabled} className="mt-0.5 size-[1.125rem] shrink-0 accent-accent" />
        <span>
          <span className="label">Email me what&apos;s due each morning</span>
          <span className="block text-sm text-muted">Sent to the address you sign in with.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="digest_hour" className="label">
            Arrives around
          </label>
          <select id="digest_hour" name="digest_hour" defaultValue={profile?.digest_hour ?? 7} aria-describedby="digest-tz" className="field w-36">
            {HOURS.map((h) => (
              <option key={h.value} value={h.value}>
                {h.label}
              </option>
            ))}
          </select>
        </div>
        <SubmitButton pendingLabel="Saving…" className="btn btn-lg">
          Save
        </SubmitButton>
      </div>
      <p id="digest-tz" className="text-sm text-muted">
        {profile?.time_zone
          ? `Your time zone: ${profile.time_zone.replaceAll("_", " ")}. It follows the device you last used.`
          : "Your time zone is saved the next time Conexus is open in your browser."}
      </p>
    </RowForm>
  );
}

async function LogAddress() {
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("log_token").maybeSingle<{ log_token: string | null }>();
  const domain = inboundDomain();
  if (!profile?.log_token || !domain) return <p className="text-sm text-muted">Your address isn&apos;t ready yet. Refresh in a minute.</p>;
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <CopyField
        id="log-address"
        label="Your logging address"
        value={logAddress(profile.log_token, domain)}
        hint="Private to you: anything sent to it is logged to your account. Save it as a contact in your email app."
      />
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>
          <span className="font-medium">BCC it</span> when you email someone. We log it to whoever is in To and Cc.
        </li>
        <li>
          <span className="font-medium">Forward a sent email</span> to it. We read who it was to from the forwarded header.
        </li>
        <li>We match people by email address. If we can&apos;t, the email waits on Today under &ldquo;Emails to sort&rdquo;.</li>
      </ul>
      <p className="text-sm text-muted">We keep the subject and addresses, not the message itself.</p>
    </div>
  );
}

const GMAIL_RESULT: Record<string, { tone: "success" | "error"; text: string }> = {
  connected: { tone: "success", text: "Gmail connected. Its last 30 days are being read now: refresh in a minute to see them on timelines." },
  reconnected: { tone: "success", text: "Gmail reconnected. Checking it again now." },
  denied: { tone: "error", text: "Gmail wasn't connected: Google says access was declined." },
  scope: { tone: "error", text: "Gmail wasn't connected: tick “View your email message metadata” on Google's screen, then try again." },
  limit: { tone: "error", text: `You can connect up to ${MAX_GMAIL_ACCOUNTS} Gmail accounts. Disconnect one to add another.` },
  error: { tone: "error", text: "Couldn't connect Gmail. Try again." },
  off: { tone: "error", text: "Gmail isn't set up on this server yet." },
};

type GmailAccount = { id: string; email: string; synced_at: string | null; last_error: string | null };

async function GmailSection({ searchParams }: Pick<PageProps<"/settings">, "searchParams">) {
  const supabase = await createClient();
  const [sp, { data: auth }, { today, timeZone }] = await Promise.all([searchParams, supabase.auth.getClaims(), userNow()]);
  const admin = createAdminClient();
  // The admin client skips RLS (the table has no policies, to keep tokens server-only): filter by user.
  const { data } =
    admin && auth?.claims.sub
      ? await admin.from("google_accounts").select("id, email, synced_at, last_error").eq("user_id", auth.claims.sub).order("connected_at")
      : { data: null };
  const accounts = (data ?? []) as GmailAccount[];
  const result = typeof sp.gmail === "string" ? GMAIL_RESULT[sp.gmail] : undefined;
  const checked = (a: GmailAccount) =>
    a.synced_at ? `Last checked ${describeAgo(new Date(a.synced_at).toLocaleDateString("en-CA", { timeZone }), today)}` : "Reading the last 30 days now";

  return (
    <div className="flex max-w-xl flex-col gap-4">
      {result && <Alert tone={result.tone}>{result.text}</Alert>}
      {accounts.length > 0 ? (
        <>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {accounts.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <p className="break-all font-medium">{a.email}</p>
                    <p className="text-sm text-muted">{checked(a)}.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.last_error && (
                      <a href="/auth/google/start" className="btn">
                        Connect again<span className="sr-only"> {a.email}</span>
                      </a>
                    )}
                    <RowForm action={disconnectGmail} motion={false}>
                      <input type="hidden" name="id" value={a.id} />
                      {/* Ghost buttons sit flush with the text edge: right on wide screens, left once they wrap. */}
                      <SubmitButton pendingLabel="Disconnecting…" className={`btn btn-ghost sm:-mr-3 ${a.last_error ? "" : "max-sm:-ml-3"}`}>
                        Disconnect<span className="sr-only"> {a.email}</span>
                      </SubmitButton>
                    </RowForm>
                  </div>
                </div>
                {a.last_error && <Alert tone="error">{a.last_error}</Alert>}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">Each account is checked every hour and when you open Today.</p>
          <div className="flex flex-wrap gap-2">
            <RowForm action={syncGmailNow} motion={false}>
              <SubmitButton pendingLabel="Checking…" className="btn">
                Check now
              </SubmitButton>
            </RowForm>
            {accounts.length < MAX_GMAIL_ACCOUNTS && (
              <a href="/auth/google/start" className="btn">
                <Plus aria-hidden className="size-4" />
                Connect another Gmail account
              </a>
            )}
          </div>
        </>
      ) : (
        <>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Emails you send to a contact are logged and count toward your daily goal.</li>
            <li>When someone with an open ask replies, Today asks you how it went, and follow-up reminders stop.</li>
            <li>Contacts are matched by email address. Everyone else is ignored.</li>
            <li>Connect any Gmail account, not just the one you sign in with, and add more later (school, work).</li>
          </ul>
          <p className="text-sm text-muted">
            Conexus sees only senders, recipients, subjects and dates, never what an email says. Disconnect at any time.
          </p>
          <div>
            {/* A plain link: the browser goes to Google's account picker and back. */}
            <a href="/auth/google/start" className="btn btn-primary">
              Connect Gmail
            </a>
          </div>
        </>
      )}
    </div>
  );
}
