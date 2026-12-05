import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { AskActions, smallBtn } from "@/components/ask-actions";
import { SubmitButton } from "@/components/submit-button";
import { ASK_KIND_LABEL, nextStepLabel, type AskKind, type AskStatus } from "@/lib/asks";
import { describeAgo, describeDue, formatDay, type Day } from "@/lib/dates";
import { cadenceLabel, INTERACTION_LABEL, type InteractionKind } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { deleteContact, deleteInteraction } from "../actions";
import { AddAskForm, LogInteractionForm } from "./forms";

export const metadata: Metadata = { title: "Contact · Connect" };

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
      <Link href="/contacts" className="text-sm text-indigo-600 hover:underline">
        ← Contacts
      </Link>
      <Suspense fallback={<div aria-hidden className="h-96 animate-pulse rounded-xl bg-black/5 dark:bg-white/10" />}>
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
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{contact.full_name}</h1>
          {(contact.role || contact.company) && (
            <p className="mt-1 opacity-75">{[contact.role, contact.company].filter(Boolean).join(" at ")}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {contact.linkedin_url && (
              // rel=noopener noreferrer: the new tab can't control this one or see where it came from.
              <a href={contact.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                LinkedIn ↗
              </a>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="text-indigo-600 hover:underline">
                {contact.email}
              </a>
            )}
            {contact.tags.map((t) => (
              <Link
                key={t}
                href={`/contacts?q=${encodeURIComponent(t)}`}
                className="rounded bg-black/5 px-1.5 py-0.5 text-xs hover:bg-black/10 dark:bg-white/10"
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-8">
          <Card title="Asks" hint="Referrals, intros or advice you want from them.">
            {openAsks.length > 0 && (
              <ul className="mb-5 divide-y divide-black/10 dark:divide-white/10">
                {openAsks.map((a) => (
                  <li key={a.id} className="py-3 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm">
                        <Badge>{ASK_KIND_LABEL[a.kind]}</Badge> {a.title}
                      </p>
                      {a.next_action_on && (
                        <p className={`text-xs ${a.next_action_on < today ? "font-medium text-red-600 dark:text-red-400" : "opacity-60"}`}>
                          {describeDue(a.next_action_on, today)}
                        </p>
                      )}
                    </div>
                    <p className="mt-1 text-sm opacity-70">Next: {nextStepLabel(a)}</p>
                    <AskActions id={a.id} status={a.status} />
                  </li>
                ))}
              </ul>
            )}
            <AddAskForm contactId={contact.id} today={today} company={contact.company} />
            {closedAsks.length > 0 && (
              <ul className="mt-5 space-y-1 border-t border-black/10 pt-4 text-sm dark:border-white/10">
                {closedAsks.map((a) => (
                  <li key={a.id} className="opacity-60">
                    {a.status === "won" ? "✓ Got it:" : "Closed:"} {a.title}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Timeline" hint="Every conversation, in one place.">
            <LogInteractionForm contactId={contact.id} today={today} />
            {interactions?.length ? (
              <ol className="mt-6 space-y-4 border-l border-black/10 pl-4 dark:border-white/15">
                {interactions.map((i) => (
                  <li key={i.id} className="group relative">
                    <span aria-hidden className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-medium">{INTERACTION_LABEL[i.kind] ?? i.kind}</p>
                      <div className="flex items-center gap-3">
                        <time dateTime={i.occurred_at} className="text-xs opacity-60" title={formatDay(dayOf(i.occurred_at))}>
                          {describeAgo(dayOf(i.occurred_at), today)}
                        </time>
                        <form action={deleteInteraction}>
                          <input type="hidden" name="id" value={i.id} />
                          <SubmitButton
                            aria-label={`Delete this ${INTERACTION_LABEL[i.kind] ?? "entry"}`}
                            className="text-xs opacity-0 transition hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-60"
                          >
                            Delete
                          </SubmitButton>
                        </form>
                      </div>
                    </div>
                    {i.summary && <p className="mt-0.5 whitespace-pre-wrap text-sm opacity-80">{i.summary}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm opacity-60">Nothing logged yet. Add your first conversation above.</p>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Details">
            <dl className="space-y-3 text-sm">
              <Fact label="Keep in touch">
                {cadenceLabel(contact.cadence_days)}
                {contact.next_touch_on && (
                  <span className={`block ${contact.next_touch_on <= today ? "text-amber-700 dark:text-amber-400" : "opacity-60"}`}>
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
          {contact.notes && (
            <Card title="Notes">
              <p className="whitespace-pre-wrap text-sm">{contact.notes}</p>
            </Card>
          )}
          <details className="rounded-xl border border-red-600/30 p-4 text-sm">
            <summary className="cursor-pointer font-medium text-red-700 dark:text-red-400">Delete contact</summary>
            <p className="mt-2 opacity-75">This also deletes their timeline and asks. It can&apos;t be undone.</p>
            <form action={deleteContact} className="mt-3">
              <input type="hidden" name="id" value={contact.id} />
              <SubmitButton pendingLabel="Deleting…" className="rounded-md bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-500">
                Delete {contact.full_name}
              </SubmitButton>
            </form>
          </details>
        </aside>
      </div>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-black/10 p-5 dark:border-white/10">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-sm opacity-60">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide opacity-50">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded bg-black/5 px-1.5 py-0.5 text-xs dark:bg-white/10">{children}</span>;
}
