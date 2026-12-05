import { ArrowLeft, ExternalLink } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { BriefCard, DraftMessage, type DraftOption } from "@/components/ai";
import { AskActions } from "@/components/ask-actions";
import { inputClass } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { DueBadge, Section, Tabs } from "@/components/ui";
import { VillageCompanyCheck } from "@/components/village";
import { ASK_KIND_LABEL, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { aiConfigured } from "@/lib/ai/claude";
import { jobLine } from "@/lib/job-changes";
import { aiUsesLeft } from "@/lib/ai/data";
import { describeAgo, describeDue, formatDay, type Day } from "@/lib/dates";
import { cadenceLabel, INTERACTION_LABEL, type InteractionKind } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { getVillageState } from "@/lib/village";
import { setContactDomain } from "@/lib/village-actions";
import { deleteContact, deleteInteraction } from "../actions";
import { AddAskForm, EditAsk, LogInteractionForm } from "./forms";
import { Deadline } from "@/components/deadline";

export const metadata: Metadata = { title: "Contact · Conexus" };

type Contact = {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  email: string | null;
  linkedin_url: string | null;
  how_met: string | null;
  notes: string | null;
  tags: string[];
  cadence_days: number | null;
  next_touch_on: string | null;
  last_touch_at: string | null;
  source: string;
  connected_on: string | null;
  company_domain: string | null;
  brief: string | null;
  brief_at: string | null;
  created_at: string;
};
type Interaction = { id: string; kind: InteractionKind; summary: string | null; occurred_at: string };
type Ask = {
  id: string;
  kind: AskKind;
  title: string;
  status: AskStatus;
  follow_ups: number;
  next_action_on: string | null;
  deadline: string | null;
  closed_at: string | null;
  job_url: string | null;
};

export default function ContactPage({ params, searchParams }: PageProps<"/contacts/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/contacts" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Contacts
      </Link>
      <Suspense fallback={<div aria-hidden className="h-96 animate-pulse rounded-lg bg-subtle" />}>
        <ContactDetail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ContactDetail({ params, searchParams }: PageProps<"/contacts/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab = sp.tab === "asks" ? "asks" : sp.tab === "about" ? "about" : "timeline";
  if (!z.uuid().safeParse(id).success) notFound();

  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const [{ data: contact }, { data: interactions }, { data: asks }] = await Promise.all([
    supabase.from("contacts").select("*").eq("id", id).maybeSingle<Contact>(),
    supabase
      .from("interactions")
      .select("id, kind, summary, occurred_at")
      .eq("contact_id", id)
      .order("occurred_at", { ascending: false })
      .limit(200)
      .returns<Interaction[]>(),
    supabase
      .from("asks")
      .select("id, kind, title, status, follow_ups, next_action_on, deadline, job_url, closed_at")
      .eq("contact_id", id)
      .order("created_at", { ascending: false })
      .returns<Ask[]>(),
  ]);
  // RLS returns nothing for someone else's contact, so "not yours" and "doesn't exist" look the same.
  if (!contact) notFound();

  const dayOf = (iso: string): Day => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));
  const openAsks = (asks ?? []).filter((a) => !a.closed_at);
  const closedAsks = (asks ?? []).filter((a) => a.closed_at);

  // AI: only when the server has a key. Drafts for a check-in, each open ask, and thanks for a yes.
  const ai = aiConfigured() ? { usesLeft: await aiUsesLeft(supabase, today) } : null;
  const { data: newJobs } = await supabase
    .from("job_changes")
    .select("id, new_company, new_role")
    .eq("contact_id", id)
    .eq("status", "new")
    .order("created_at", { ascending: false })
    .limit(1);
  const draftOptions: DraftOption[] = [
    ...(newJobs ?? []).map((j) => ({ value: `congrats:${j.id}`, label: `Congratulate: ${jobLine(j.new_role, j.new_company) || "new job"}` })),
    ...openAsks.map((a) => ({
      value: `ask:${a.id}`,
      label: `${a.status === "planned" ? "Send the ask" : a.follow_ups >= 2 ? "Close the loop" : "Follow up"}: ${a.title}`,
    })),
    { value: "check_in", label: "Check in, no ask" },
    ...closedAsks.filter((a) => a.status === "won").map((a) => ({ value: `thanks:${a.id}`, label: `Say thank you: ${a.title}` })),
  ];
  const draft = typeof sp.draft === "string" ? sp.draft : undefined;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{contact.full_name}</h1>
          {(contact.role || contact.company) && (
            <p className="mt-2 text-base text-muted">{[contact.role, contact.company].filter(Boolean).join(" at ")}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {contact.linkedin_url && (
              // rel=noopener noreferrer: the new tab can't control this one or see where it came from.
              <a href={contact.linkedin_url} target="_blank" rel="noopener noreferrer" className="link">
                LinkedIn <ExternalLink />
              </a>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="link">
                {contact.email}
              </a>
            )}
            {contact.tags.map((t) => (
              <Link
                key={t}
                href={`/contacts?q=${encodeURIComponent(t)}`}
                className="tag hover:bg-line"
              >
                {t}
              </Link>
            ))}
          </div>
        </div>
        <Link href={`/contacts/${contact.id}/edit`} className="btn btn-lg">
          Edit
        </Link>
      </header>

      {ai && (
        <DraftMessage
          key={draft}
          subject="contact"
          id={contact.id}
          options={draftOptions}
          initial={draft}
          usesLeft={ai.usesLeft}
          reach={{ linkedin: contact.linkedin_url, email: contact.email }}
          sends="Their name, role, company, how you met and tags, your notes, their last 12 timeline entries, the ask you picked and your About you (Settings), to Claude, Anthropic's AI. Only when you press Write draft."
        />
      )}

      <Tabs
        label={`${contact.full_name}`}
        items={[
          { href: `/contacts/${contact.id}`, label: "Timeline", count: interactions?.length ?? 0, current: tab === "timeline" },
          { href: `/contacts/${contact.id}?tab=asks`, label: "Asks", count: openAsks.length, current: tab === "asks" },
          { href: `/contacts/${contact.id}?tab=about`, label: "About", current: tab === "about" },
        ]}
      />

      {tab === "timeline" && (
        <div className="space-y-6">
          <Section title="Timeline" hint="Every conversation, in one place.">
            <LogInteractionForm contactId={contact.id} today={today} />
            {interactions?.length ? (
              <ol className="mt-6 space-y-4 border-l border-line pl-4">
                {interactions.map((i) => (
                  <RowMotion key={i.id}>
                    <li id={`entry-${i.id}`} data-row tabIndex={-1} className="relative">
                      <span aria-hidden className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-bar-quiet ring-4 ring-card" />
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-medium">{INTERACTION_LABEL[i.kind] ?? i.kind}</p>
                        <div className="flex items-center gap-3">
                          <time dateTime={i.occurred_at} className="text-sm text-muted" title={formatDay(dayOf(i.occurred_at))}>
                            {describeAgo(dayOf(i.occurred_at), today)}
                          </time>
                          <RowForm action={deleteInteraction}>
                            <input type="hidden" name="id" value={i.id} />
                            <SubmitButton
                              aria-label={`Delete this ${INTERACTION_LABEL[i.kind] ?? "entry"}`}
                              className="rounded px-1 text-sm text-muted transition hover:text-danger-ink"
                            >
                              Delete
                            </SubmitButton>
                          </RowForm>
                        </div>
                      </div>
                      {i.summary && <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{i.summary}</p>}
                    </li>
                  </RowMotion>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-muted">Nothing logged yet. Add your first conversation above.</p>
            )}
          </Section>
        </div>
      )}

      {tab === "asks" && (
        <div className="space-y-6">
          <Section title="Asks" hint="Referrals, intros or advice you want from them.">
            {openAsks.length > 0 && (
              <ul className="mb-5 divide-y divide-line">
                {openAsks.map((a) => (
                  <RowMotion key={a.id}>
                    <li id={`ask-${a.id}`} data-row tabIndex={-1} className="py-4 first:pt-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm">
                          <span className="tag mr-1.5">{ASK_KIND_LABEL[a.kind]}</span>
                          {a.title}
                        </p>
                        {a.next_action_on && (
                          <DueBadge
                            overdue={a.next_action_on < today}
                            planned={a.status === "planned"}
                            label={describeDue(a.next_action_on, today)}
                          />
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted">Next: {nextStepLabel(a)}</p>
                      {a.deadline && (
                        <p className="mt-1">
                          <Deadline deadline={a.deadline} today={today} />
                        </p>
                      )}
                      {a.job_url && (
                        <p className="mt-1 text-sm">
                          <a href={a.job_url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-ink underline underline-offset-2">
                            Job posting<span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        </p>
                      )}
                      <AskActions id={a.id} status={a.status} emphasis={false} />
                      <EditAsk ask={a} />
                    </li>
                  </RowMotion>
                ))}
              </ul>
            )}
            <AddAskForm contactId={contact.id} today={today} company={contact.company} />
            {closedAsks.length > 0 && (
              <ul className="mt-5 space-y-1 border-t border-line pt-4 text-sm">
                {closedAsks.map((a) => (
                  <li key={a.id} className="text-muted">
                    {a.status === "won" ? "Got it:" : "Closed:"} {a.title}
                  </li>
                ))}
              </ul>
            )}
          </Section>

        </div>
      )}

      {tab === "about" && (
        <div className="space-y-6">
          {ai && (
            <Section title="Brief before you talk" hint="Who they are to you, what you've discussed, what's still open.">
              <BriefCard
                id={contact.id}
                brief={contact.brief}
                writtenAgo={contact.brief_at ? describeAgo(dayOf(contact.brief_at), today).toLowerCase() : null}
                usesLeft={ai.usesLeft}
              />
            </Section>
          )}
          <Section title="Details">
            <dl className="space-y-3 text-sm">
              <Fact label="Keep in touch">
                {cadenceLabel(contact.cadence_days)}
                {contact.next_touch_on && (
                  <span className={`block ${contact.next_touch_on <= today ? "text-warn-ink" : "text-muted"}`}>
                    Next: {describeDue(contact.next_touch_on, today).replace("Due ", "")}
                  </span>
                )}
              </Fact>
              <Fact label="Last in touch">
                {contact.last_touch_at ? describeAgo(dayOf(contact.last_touch_at), today) : "Not yet"}
              </Fact>
              {contact.how_met && <Fact label="How you met">{contact.how_met}</Fact>}
              {contact.connected_on && <Fact label="Connected on LinkedIn">{formatDay(contact.connected_on)}</Fact>}
              <Fact label="Added">{formatDay(dayOf(contact.created_at))}</Fact>
            </dl>
          </Section>
          {contact.company && (
            <Suspense>
              <ContactVillage contact={contact} />
            </Suspense>
          )}
          {contact.notes && (
            <Section title="Notes">
              <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
            </Section>
          )}
          <details className="rounded-lg border border-danger/25 bg-card p-4 text-sm">
            <summary className="cursor-pointer font-medium text-danger-ink">Delete contact</summary>
            <p className="mt-2 text-muted">This also deletes their timeline and asks. It can&apos;t be undone.</p>
            <form action={deleteContact} className="mt-3">
              <input type="hidden" name="id" value={contact.id} />
              <SubmitButton pendingLabel="Deleting…" className="btn btn-danger">
                Delete {contact.full_name}
              </SubmitButton>
            </form>
          </details>
        </div>
      )}
    </div>
  );
}

/** Who else you know at this contact's company, from Village. Hidden when Village isn't set up. */
async function ContactVillage({ contact }: { contact: Contact }) {
  const state = await getVillageState();
  if (state.kind === "off") return null;
  const company = contact.company ?? "their company";
  const title = `Your network at ${company}`;
  if (state.kind === "unlinked" || state.kind === "revoked") {
    return (
      <Section title={title}>
        <p className="text-sm text-muted">Connect Village to see who else you know at {company}.</p>
        <a href="/auth/village" className="btn mt-3 w-full">
          Connect Village
        </a>
      </Section>
    );
  }
  if (state.kind !== "ready") return null;
  if (contact.company_domain) {
    return (
      <Section title={title} hint={`From Village · ${contact.company_domain}`}>
        <VillageCompanyCheck domain={contact.company_domain} company={company} />
      </Section>
    );
  }
  return (
    <Section title={title} hint="Village looks companies up by website.">
      <form action={setContactDomain} className="flex gap-2 *:min-w-0">
        <input type="hidden" name="id" value={contact.id} />
        <input type="hidden" name="from" value="website" />
        <label htmlFor="company-domain" className="sr-only">
          {company} website
        </label>
        <input id="company-domain" name="domain" placeholder="stripe.com" required className={inputClass} />
        <SubmitButton pendingLabel="Saving…" className="btn shrink-0">
          Check
        </SubmitButton>
      </form>
      {contact.linkedin_url && (
        <form action={setContactDomain} className="mt-2">
          <input type="hidden" name="id" value={contact.id} />
          <input type="hidden" name="from" value="linkedin" />
          <SubmitButton pendingLabel="Looking up…" className="btn btn-ghost -ml-3">
            Find it from their LinkedIn
          </SubmitButton>
        </form>
      )}
    </Section>
  );
}


function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

