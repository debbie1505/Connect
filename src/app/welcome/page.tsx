import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AboutFill } from "@/components/about-fill";
import { AboutFromExport } from "@/components/about-from-export";
import { Alert, Field } from "@/components/form";
import { ArrowLeft, ArrowRight, ExternalLink } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, SkeletonRows } from "@/components/ui";
import { aiConfigured } from "@/lib/ai/claude";
import { ASK_KIND_LABEL, ASK_KINDS } from "@/lib/asks";
import { DAILY_GOAL_OPTIONS, FIRST_PEOPLE_MAX, GOALS, nextStepHref, prevStepHref, stepFrom, stepIndex, STEPS, type StepId } from "@/lib/onboarding";
import { createClient } from "@/lib/supabase/server";
import { getVillageState } from "@/lib/village";
import { ImportForm } from "../(app)/contacts/import/import-form";
import { ActionForm } from "./action-form";
import { addFirstPerson, chooseFirstPeople, finishSetup, saveBasics, saveProfileStep } from "./actions";

// First-run setup, one step per screen (?step=you|profile|network|people). Each step saves on
// Continue and can be skipped; the last one puts real people on Today, so it isn't empty.
export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return (
    <Suspense fallback={<SkeletonRows rows={3} />}>
      <Step searchParams={searchParams} />
    </Suspense>
  );
}

async function Step({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const params = await searchParams;
  const step = stepFrom(params.step);
  const village = typeof params.village === "string" ? params.village : null;
  return (
    <div className="space-y-8">
      <Progress step={step} />
      {step === "you" && <StepYou />}
      {step === "profile" && <StepProfile villageResult={village} />}
      {step === "network" && <StepNetwork />}
      {step === "people" && <StepPeople />}
    </div>
  );
}

function Progress({ step }: { step: StepId }) {
  const current = stepIndex(step);
  return (
    <nav aria-label="Setup progress">
      <p className="text-sm text-muted">
        Step <span className="tabular-nums">{current + 1}</span> of {STEPS.length}
        <span className="sm:hidden"> · {STEPS[current]!.title}</span>
      </p>
      <ol className="mt-3 grid grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li key={s.id} aria-current={i === current ? "step" : undefined}>
            <span aria-hidden className={`block h-1 rounded-full ${i <= current ? "bg-accent" : "bg-line"}`} />
            <span className={`mt-2 block text-xs max-sm:sr-only ${i === current ? "font-medium text-ink" : "text-muted"}`}>
              {s.title}
              {i < current && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function StepHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header>
      <h1 className="page-title">{title}</h1>
      <p className="mt-2 text-base text-muted">{children}</p>
    </header>
  );
}

/** Back on the left; Skip and the main button on the right. */
function Footer({ step, skip, children }: { step: StepId; skip?: ReactNode; children?: ReactNode }) {
  const back = prevStepHref(step);
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      {back ? (
        <Link href={back} className="btn btn-ghost -ml-3 self-start">
          <ArrowLeft /> Back
        </Link>
      ) : (
        <span />
      )}
      {/* Phones: full-width buttons, the main one on top. */}
      <div className="flex flex-col-reverse gap-2 max-sm:*:w-full sm:flex-row sm:items-center">
        {skip}
        {children}
      </div>
    </div>
  );
}

function SkipLink({ step, label = "Skip for now" }: { step: StepId; label?: string }) {
  return (
    <Link href={nextStepHref(step) ?? "/today"} className="btn btn-ghost">
      {label}
    </Link>
  );
}

// ─── 1. About you ─────────────────────────────────────────────────────────────

async function StepYou() {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, goals, daily_goal")
    .maybeSingle<{ full_name: string | null; goals: string[] | null; daily_goal: number | null }>();
  const goals = new Set(profile?.goals ?? []);
  const daily = profile?.daily_goal ?? 5;
  const dailyOptions = (DAILY_GOAL_OPTIONS as readonly number[]).includes(daily) ? [...DAILY_GOAL_OPTIONS] : [...DAILY_GOAL_OPTIONS, daily].sort((a, b) => a - b);

  return (
    <>
      <StepHeader title="Welcome to Connect">
        A few quick questions, then we&apos;ll set up Today so you know exactly who to reach out to first.
      </StepHeader>
      <ActionForm action={saveBasics} className="card flex flex-col gap-8 p-6 sm:p-8">
        <Field label="Your name" id="full_name" required maxLength={200} autoComplete="name" defaultValue={profile?.full_name ?? ""} />

        <fieldset>
          <legend className="label">What brings you here?</legend>
          <p className="mt-1 text-sm text-muted">Pick any. AI drafts use this to word your messages.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {GOALS.map((g) => (
              <label
                key={g.value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-card p-3.5 transition-colors hover:border-zinc-300 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent/20"
              >
                <input type="checkbox" name="goals" value={g.value} defaultChecked={goals.has(g.value)} className="mt-0.5 size-[1.125rem] shrink-0 accent-accent" />
                <span>
                  <span className="block text-[0.9375rem] font-medium">{g.label}</span>
                  <span className="block text-sm text-muted">{g.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">How many people do you want to reach out to each day?</legend>
          <p className="mt-1 text-sm text-muted">Connection requests and messages. Today tracks it, and you can change it in Settings.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {dailyOptions.map((n) => (
              <label
                key={n}
                className="flex min-w-20 cursor-pointer items-center justify-center rounded-lg border border-line bg-card px-4 py-2.5 text-[0.9375rem] font-medium tabular-nums transition-colors hover:border-zinc-300 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-ink has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-accent/20"
              >
                <input type="radio" name="daily_goal" value={n} defaultChecked={n === daily} className="sr-only" />
                {n} a day
              </label>
            ))}
          </div>
        </fieldset>

        <Footer step="you">
          <SubmitButton pendingLabel="Saving…" className="btn btn-primary btn-lg">
            Continue <ArrowRight />
          </SubmitButton>
        </Footer>
      </ActionForm>
    </>
  );
}

// ─── 2. Your profile ──────────────────────────────────────────────────────────

async function StepProfile({ villageResult }: { villageResult: string | null }) {
  const supabase = await createClient();
  const ai = aiConfigured();
  const [{ data: profile }, village] = await Promise.all([
    supabase
      .from("profiles")
      .select("headline, blurb, about_autofill_status")
      .maybeSingle<{ headline: string | null; blurb: string | null; about_autofill_status: "filled" | "not_found" | null }>(),
    ai ? getVillageState() : Promise.resolve({ kind: "off" as const }),
  ]);
  const linked = village.kind === "ready" || village.kind === "setup" || village.kind === "syncing";
  const canConnect = village.kind === "unlinked" || village.kind === "revoked";

  return (
    <>
      <StepHeader title="Tell people who you are">
        A headline and a few lines about you. AI drafts start from this, so your messages sound like you.
      </StepHeader>

      {villageResult === "linked" && <Alert tone="success">Village is connected. Paste your LinkedIn link below.</Alert>}
      {(villageResult === "error" || villageResult === "cancelled") && (
        <Alert tone="error">Village didn&apos;t connect. You can try again, or write it yourself below.</Alert>
      )}

      {linked && <AboutFill status={profile?.about_autofill_status ?? null} />}
      {ai && !linked && <AboutFromExport />}
      {canConnect && (
        <section aria-labelledby="fill-linkedin" className="rounded-lg bg-subtle px-5 py-4">
          <h2 id="fill-linkedin" className="label">
            Fill this in from your LinkedIn profile
          </h2>
          <p className="mt-1 text-sm text-muted">
            Connect Village and paste your LinkedIn link: Claude writes these two fields from your profile. Village also finds
            people who can introduce you, later on Grow. You sign in on Village&apos;s site and come straight back here.
          </p>
          <a href="/auth/village?return=welcome" className="btn mt-3">
            Connect Village <ExternalLink />
          </a>
        </section>
      )}

      <ActionForm key={`${profile?.headline}|${profile?.blurb}`} action={saveProfileStep} className="card flex flex-col gap-5 p-6 sm:p-8">
        <Field
          label="Headline"
          id="headline"
          maxLength={120}
          defaultValue={profile?.headline ?? ""}
          placeholder="e.g. Computer science student looking for SWE internships"
        />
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
            placeholder="What you do, what you're working toward, and what you'd like help with."
            className="field"
          />
        </div>
        <Footer step="profile" skip={<SkipLink step="profile" />}>
          <SubmitButton pendingLabel="Saving…" className="btn btn-primary btn-lg">
            Continue <ArrowRight />
          </SubmitButton>
        </Footer>
      </ActionForm>
    </>
  );
}

// ─── 3. Your network ──────────────────────────────────────────────────────────

async function StepNetwork() {
  const supabase = await createClient();
  const { count } = await supabase.from("contacts").select("id", { count: "exact", head: true });
  const next = nextStepHref("network")!;

  if (count) {
    return (
      <>
        <StepHeader title="Your network is in">
          You have <span className="tabular-nums">{count.toLocaleString()}</span> {count === 1 ? "contact" : "contacts"} in Connect. Next, choose who
          to reach out to first.
        </StepHeader>
        <Footer step="network">
          <Link href={next} className="btn btn-primary btn-lg">
            Continue <ArrowRight />
          </Link>
        </Footer>
      </>
    );
  }

  return (
    <>
      <StepHeader title="Bring in your LinkedIn connections">
        Import everyone at once: names, companies, roles and when you connected. Connect never asks for your LinkedIn password.
      </StepHeader>
      <section aria-labelledby="get-file" className="card p-6 sm:p-8">
        <h2 id="get-file" className="section-title">
          Get the file from LinkedIn
        </h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            Open{" "}
            <a href="https://www.linkedin.com/mypreferences/d/download-my-data" target="_blank" rel="noopener noreferrer" className="link">
              Get a copy of your data <ExternalLink />
            </a>{" "}
            on LinkedIn.
          </li>
          <li>
            Choose <strong>Want something in particular?</strong>, tick <strong>Connections</strong>, then <strong>Request archive</strong>.
          </li>
          <li>LinkedIn emails you a link, usually within 10 minutes. Unzip it and upload <strong>Connections.csv</strong> here.</li>
        </ol>
        <div className="mt-6">
          <ImportForm next={{ href: next, label: "Continue" }} />
        </div>
      </section>
      <p className="text-sm text-muted">
        Waiting for LinkedIn&apos;s email? Carry on and import it later from Contacts. You can add people one at a time in the next step.
      </p>
      <Footer step="network" skip={<SkipLink step="network" label="I'll import later" />} />
    </>
  );
}

// ─── 4. First people ──────────────────────────────────────────────────────────

type PersonRow = { id: string; full_name: string; company: string | null; role: string | null };

async function StepPeople() {
  const supabase = await createClient();
  const { data: people } = await supabase
    .from("contacts")
    .select("id, full_name, company, role")
    .order("connected_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(FIRST_PEOPLE_MAX)
    .returns<PersonRow[]>();

  const skip = (
    <button formAction={finishSetup} formNoValidate className="btn btn-ghost">
      Skip and go to Today
    </button>
  );

  if (!people?.length) {
    return (
      <>
        <StepHeader title="Who do you want to reach out to?">
          Add one person you&apos;d like to talk to: a recruiter, a friend at a company you like, a professor. They&apos;ll be first on Today.
        </StepHeader>
        <ActionForm action={addFirstPerson} className="card flex flex-col gap-5 p-6 sm:p-8">
          <Field label="Their name" id="full_name" required maxLength={200} autoComplete="off" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Company" id="company" maxLength={200} autoComplete="off" />
            <Field label="Role" id="role" maxLength={200} autoComplete="off" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ask_kind" className="label">
                What would you like to ask for?
              </label>
              <select id="ask_kind" name="ask_kind" defaultValue="" className="field">
                <option value="">Nothing yet, just stay in touch</option>
                {ASK_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k === "other" ? "Something else" : `A ${ASK_KIND_LABEL[k].toLowerCase()}`}
                  </option>
                ))}
              </select>
            </div>
            <Field label="Details (optional)" id="ask_detail" maxLength={250} placeholder="e.g. Referral for the SWE internship" />
          </div>
          <Field
            label="Deadline (optional)"
            id="ask_deadline"
            type="date"
            className="field w-48"
            hint={<p className="text-sm text-muted">When the application closes, for example. Connect reminds you early enough.</p>}
          />
          <Footer step="people" skip={skip}>
            <SubmitButton pendingLabel="Adding…" className="btn btn-primary btn-lg">
              Add and go to Today
            </SubmitButton>
          </Footer>
        </ActionForm>
      </>
    );
  }

  return (
    <>
      <StepHeader title="Who do you want to stay in touch with?">
        Here are your most recent connections. Choose a few: two show up on Today now and two more each day after.
      </StepHeader>
      <ActionForm action={chooseFirstPeople} className="card flex flex-col gap-6 p-6 sm:p-8">
        <fieldset>
          <legend className="sr-only">People to stay in touch with</legend>
          <ul className="-mx-6 divide-y divide-line border-y border-line sm:-mx-8">
            {people.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-4 px-6 py-3.5 transition-colors hover:bg-subtle has-[:checked]:bg-accent-soft sm:px-8">
                  <input type="checkbox" name="ids" value={p.id} className="size-[1.125rem] shrink-0 accent-accent" />
                  <Avatar name={p.full_name} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.full_name}</span>
                    {(p.role || p.company) && <span className="block truncate text-sm text-muted">{[p.role, p.company].filter(Boolean).join(" · ")}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="cadence_days" className="label">
            After that, remind me to check in every
          </label>
          <select id="cadence_days" name="cadence_days" defaultValue="60" className="field w-48">
            <option value="30">Month</option>
            <option value="60">2 months</option>
            <option value="90">3 months</option>
          </select>
        </div>
        <Footer step="people" skip={skip}>
          <SubmitButton pendingLabel="Adding…" className="btn btn-primary btn-lg">
            Add to Today
          </SubmitButton>
        </Footer>
      </ActionForm>
    </>
  );
}
