import Link from "next/link";
import { smallBtn } from "@/components/ask-actions";
import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Section } from "@/components/ui";
import { dayIn, describeAgo } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { dismissInbound } from "./email-actions";

const SHOWN = 5;

type Row = { id: string; subject: string | null; addresses: string[]; received_at: string };

/** Emails sent to the user's log address that matched no contact. Hidden when there are none. */
export async function EmailsToSort() {
  const [supabase, { today, timeZone }] = await Promise.all([createClient(), userNow()]);
  const { data, count, error } = await supabase
    .from("inbound_emails")
    .select("id, subject, addresses, received_at", { count: "exact" })
    .eq("status", "unmatched")
    .order("received_at", { ascending: false })
    .limit(SHOWN)
    .returns<Row[]>();
  // Before the migration the table doesn't exist: show nothing.
  if (error || !data?.length) return null;
  const more = (count ?? data.length) - data.length;

  return (
    <Section title="Emails to sort" hint="We couldn't tell who these were with. Choose the contact and we'll log them." flush>
      <ul className="divide-y divide-line">
        {data.map((e) => (
          <RowMotion key={e.id}>
            <li data-row tabIndex={-1} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.subject || "(no subject)"}</p>
                <p className="truncate text-sm text-muted">
                  {e.addresses.length ? e.addresses.join(", ") : "No other addresses"} · {describeAgo(dayIn(timeZone, new Date(e.received_at)), today)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 max-sm:w-full">
                <Link href={`/today/email/${e.id}`} className={smallBtn}>
                  Choose contact
                </Link>
                <RowForm action={dismissInbound}>
                  <input type="hidden" name="id" value={e.id} />
                  <SubmitButton pendingLabel="Dismissing…" className="btn btn-ghost">
                    Dismiss
                  </SubmitButton>
                </RowForm>
              </div>
            </li>
          </RowMotion>
        ))}
      </ul>
      {more > 0 && <p className="border-t border-line px-6 py-3 text-sm text-muted">and {more} more</p>}
    </Section>
  );
}
