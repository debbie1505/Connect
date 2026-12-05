import { ArrowLeft, ExternalLink } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { AskActions, smallBtn } from "@/components/ask-actions";
import { inputClass } from "@/components/form";
import { SubmitButton } from "@/components/submit-button";
import { VillageCompanyCheck } from "@/components/village";
import { ASK_KIND_LABEL, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { describeAgo, describeDue, formatDay, type Day } from "@/lib/dates";
import { cadenceLabel, INTERACTION_LABEL, type InteractionKind } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { getVillageState } from "@/lib/village";
import { setContactDomain } from "@/lib/village-actions";
import { deleteContact, deleteInteraction } from "../actions";
import { AddAskForm, LogInteractionForm } from "./forms";

export const metadata: Metadata = { title: "Contact · Connect" };

type Contact = {
  id: string;
  full_name: string;
  company: string | null;
  company_domain: string | null;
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
  closed_at: string | null;
};

export default function ContactPage({ params }: PageProps<"/contacts/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/contacts" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Contacts
      </Link>
      <Suspense fallback={<div aria-hidden className="h-96 animate-pulse rounded-lg bg-subtle" />}>
        <ContactDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ContactDetail({ params }: Pick<PageProps<"/contacts/[id]">, "params">) {
  const { id } = await params;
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
      .select("id, kind, title, status, follow_ups, next_action_on, closed_at")
      .eq("contact_id", id)
      .order("created_at", { ascending: false })
      .returns<Ask[]>(),
  ]);
  // RLS returns nothing for someone else's contact, so "not yours" and "doesn't exist" look the same.
  if (!contact) notFound();

  const dayOf = (iso: string): Day => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(iso));
  const openAsks = (asks ?? []).filter((a) => !a.closed_at);
  const closedAsks = (asks ?? []).filter((a) => a.closed_at);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{contact.full_name}</h1>
          {(contact.role || contact.company) && (
            <p className="mt-1 text-muted">{[contact.role, contact.company].filter(Boolean).join(" at ")}</p>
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
                className="rounded-lg bg-subtle px-1.5 py-0.5 text-xs hover:bg-subtle"
              >
                {t}
              </Link>
            ))}
          </div>
        </div>
        <Link href={`/contacts/${contact.id}/edit`} className={smallBtn}>
          Edit
        </Link>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card title="Asks" hint="Referrals, intros or advice you want from them.">
            {openAsks.length > 0 && (
              <ul className="mb-5 divide-y divide-line">
                {openAsks.map((a) => (
                  <li key={a.id} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm">
                        <Badge>{ASK_KIND_LABEL[a.kind]}</Badge> {a.title}
                      </p>
                      {a.next_action_on && (
                        <p className={`text-xs ${a.next_action_on < today ? "font-medium text-danger-ink" : "text-muted"}`}>
                          {describeDue(a.next_action_on, today)}
                        </p>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted">Next: {nextStepLabel(a)}</p>
                    <AskActions id={a.id} status={a.status} />
                  </li>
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
          </Card>

          <Card title="Timeline" hint="Every conversation, in one place.">
            <LogInteractionForm contactId={contact.id} today={today} />
            {interactions?.length ? (
              <ol className="mt-6 space-y-4 border-l border-line pl-4">
                {interactions.map((i) => (
                  <li key={i.id} className="group relative">
                    <span aria-hidden className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-accent ring-4 ring-card" />
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-medium">{INTERACTION_LABEL[i.kind] ?? i.kind}</p>
                      <div className="flex items-center gap-3">
                        <time dateTime={i.occurred_at} className="text-xs text-muted" title={formatDay(dayOf(i.occurred_at))}>
                          {describeAgo(dayOf(i.occurred_at), today)}
                        </time>
                        <form action={deleteInteraction}>
                          <input type="hidden" name="id" value={i.id} />
                          <SubmitButton
                            aria-label={`Delete this ${INTERACTION_LABEL[i.kind] ?? "entry"}`}
                            className="text-xs text-muted transition hover:text-danger-ink sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100"
                          >
                            Delete
                          </SubmitButton>
                        </form>
                      </div>
                    </div>
                    {i.summary && <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{i.summary}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-muted">Nothing logged yet. Add your first conversation above.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Details">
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
          </Card>
          <Suspense fallback={null}>
            <ContactVillage contact={contact} />
          </Suspense>
          {contact.notes && (
            <Card title="Notes">
              <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
            </Card>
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
        </aside>
      </div>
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
      <Card title={title}>
        <p className="text-sm text-muted">Connect Village to see who else you know at {company}.</p>
        <a href="/auth/village" className="btn mt-3 w-full">
          Connect Village
        </a>
      </Card>
    );
  }
  if (state.kind !== "ready") return null;
  if (contact.company_domain) {
    return (
      <Card title={title} hint={`From Village · ${contact.company_domain}`}>
        <VillageCompanyCheck domain={contact.company_domain} company={company} />
      </Card>
    );
  }
  return (
    <Card title={title} hint="Village looks companies up by website.">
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
    </Card>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <h2 className="section-title">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-lg bg-subtle px-1.5 py-0.5 text-xs">{children}</span>;
}
