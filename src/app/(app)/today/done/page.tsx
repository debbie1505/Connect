import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { ArrowLeft } from "@/components/icons";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { SkeletonRows } from "@/components/ui";
import type { AskStatus } from "@/lib/asks";
import { formatDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { touchContact, updateAsk } from "../actions";

export const metadata: Metadata = { title: "Did you do it? · Conexus" };

// Where the morning email's "I did it" links land. Opening the link changes nothing (mail apps and
// link scanners open links on their own): the user confirms with a button here.
export default function DonePage({ searchParams }: PageProps<"/today/done">) {
  return (
    <div className="max-w-xl space-y-6">
      <Link href="/today" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Today
      </Link>
      <Suspense fallback={<SkeletonRows rows={2} />}>
        <Confirm searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const uuid = /^[0-9a-f-]{36}$/;

async function Confirm({ searchParams }: Pick<PageProps<"/today/done">, "searchParams">) {
  const params = await searchParams;
  const askId = typeof params.ask === "string" && uuid.test(params.ask) ? params.ask : null;
  const contactId = typeof params.contact === "string" && uuid.test(params.contact) ? params.contact : null;
  const supabase = await createClient();
  const { today } = await userNow();

  if (askId) {
    const { data: ask } = await supabase
      .from("asks")
      .select("id, title, status, next_action_on, closed_at, contact:contacts(full_name)")
      .eq("id", askId)
      .maybeSingle<{ id: string; title: string; status: AskStatus; next_action_on: string | null; closed_at: string | null; contact: { full_name: string } | null }>();
    if (!ask) return <Gone />;
    const name = ask.contact?.full_name ?? "them";
    if (ask.closed_at || !ask.next_action_on || ask.next_action_on > today) {
      return (
        <Card title={`All set with ${name}`}>
          {ask.next_action_on && !ask.closed_at ? `Next step on ${formatDay(ask.next_action_on)}. We'll remind you.` : "This ask is closed."}
        </Card>
      );
    }
    const planned = ask.status === "planned";
    return (
      <Card title={planned ? `Did you send your ask to ${name}?` : `Did you follow up with ${name}?`} body={ask.title}>
        <RowForm action={updateAsk} motion={false} className="mt-6 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={ask.id} />
          <SubmitButton name="op" value={planned ? "sent" : "followed_up"} pendingLabel="Saving…" className={primaryBtn}>
            Yes, I did
          </SubmitButton>
          <SubmitButton name="days" value="3" pendingLabel="Saving…" className={smallBtn}>
            Not yet, remind me in 3 days
          </SubmitButton>
        </RowForm>
      </Card>
    );
  }

  if (contactId) {
    const { data: contact } = await supabase
      .from("contacts")
      .select("id, full_name, next_touch_on")
      .eq("id", contactId)
      .maybeSingle<{ id: string; full_name: string; next_touch_on: string | null }>();
    if (!contact) return <Gone />;
    if (!contact.next_touch_on || contact.next_touch_on > today) {
      return (
        <Card title={`All set with ${contact.full_name}`}>
          {contact.next_touch_on ? `Next check-in on ${formatDay(contact.next_touch_on)}.` : "No check-ins planned."}
        </Card>
      );
    }
    return (
      <Card title={`Did you check in with ${contact.full_name}?`}>
        <RowForm action={touchContact} motion={false} className="mt-6 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={contact.id} />
          <SubmitButton name="op" value="touched" pendingLabel="Saving…" className={primaryBtn}>
            Yes, I did
          </SubmitButton>
          <SubmitButton name="op" value="snooze" pendingLabel="Saving…" className={smallBtn}>
            Not yet, next week
          </SubmitButton>
        </RowForm>
      </Card>
    );
  }
  return <Gone />;
}

function Card({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <section className="card p-6 sm:p-8">
      <h1 className="page-title text-2xl">{title}</h1>
      {body && <p className="mt-2 text-muted">{body}</p>}
      {typeof children === "string" ? <p className="mt-2 text-muted">{children}</p> : children}
      {typeof children === "string" && (
        <Link href="/today" className="btn mt-6">
          Back to Today
        </Link>
      )}
    </section>
  );
}

function Gone() {
  return <Card title="That's no longer here">It may have been deleted. Today has everything that&apos;s due.</Card>;
}
