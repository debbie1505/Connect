import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryBtn } from "@/components/ask-actions";
import { inputClass } from "@/components/form";
import { ArrowLeft } from "@/components/icons";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, SkeletonRows } from "@/components/ui";
import { formatDay, dayIn } from "@/lib/dates";
import { sanitizeSearch } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { assignInbound } from "../../email-actions";

export const metadata: Metadata = { title: "Who was this email with? · Conexus" };

export default function ChooseContactPage({ params, searchParams }: PageProps<"/today/email/[id]">) {
  return (
    <div className="max-w-xl space-y-6">
      <Link href="/today" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Today
      </Link>
      <Suspense fallback={<SkeletonRows rows={3} />}>
        <Choose params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Email = { id: string; subject: string | null; addresses: string[]; received_at: string; status: string };
type Match = { id: string; full_name: string; company: string | null; role: string | null; email: string | null };

async function Choose({ params, searchParams }: PageProps<"/today/email/[id]">) {
  const [{ id }, sp, supabase, { timeZone }] = await Promise.all([params, searchParams, createClient(), userNow()]);
  const { data: email } = /^[0-9a-f-]{36}$/.test(id)
    ? await supabase.from("inbound_emails").select("id, subject, addresses, received_at, status").eq("id", id).maybeSingle<Email>()
    : { data: null };
  if (!email || email.status === "dismissed") {
    return <Done title="This email isn't waiting any more" body="It was dismissed or no longer exists." />;
  }
  if (email.status !== "unmatched") return <Done title="Logged" body="This email is on the contact's timeline, and it counts toward that day's goal." />;

  // Start from the name before the @ ("priya.shah@…" → "priya shah"), which is often right.
  const guess = email.addresses[0]?.split("@")[0]?.replace(/[._-]+/g, " ").replace(/\d+/g, "").trim() ?? "";
  const q = sanitizeSearch(typeof sp.q === "string" ? sp.q : guess);
  const { data: matches } = q
    ? await supabase
        .from("contacts")
        .select("id, full_name, company, role, email")
        .or(`full_name.ilike.%${q}%,company.ilike.%${q}%`)
        .order("full_name")
        .limit(8)
        .returns<Match[]>()
    : { data: [] as Match[] };

  return (
    <section className="card p-6 sm:p-8">
      <h1 className="page-title text-2xl">Who was this email with?</h1>
      <p className="mt-2 text-muted">
        &ldquo;{email.subject || "(no subject)"}&rdquo; · {formatDay(dayIn(timeZone, new Date(email.received_at)))}
        {email.addresses.length > 0 && <> · {email.addresses.join(", ")}</>}
      </p>

      <form role="search" className="mt-6 flex flex-col gap-1.5">
        <label htmlFor="q" className="label">
          Find the contact
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Name or company" className={`${inputClass} w-full pl-10`} />
        </div>
      </form>

      {q && !matches?.length ? (
        <p className="mt-4 text-sm text-muted">
          No contacts match &ldquo;{q}&rdquo;. Try another name, or{" "}
          <Link href="/contacts/new" className="font-medium text-accent-ink underline underline-offset-2">
            add them as a contact
          </Link>{" "}
          first.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {(matches ?? []).map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
              <Avatar name={c.full_name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.full_name}</p>
                <p className="truncate text-sm text-muted">{[c.role, c.company, c.email].filter(Boolean).join(" · ") || "No details"}</p>
              </div>
              <RowForm action={assignInbound} motion={false}>
                <input type="hidden" name="id" value={email.id} />
                <input type="hidden" name="contact_id" value={c.id} />
                <SubmitButton pendingLabel="Logging…" className={i === 0 ? primaryBtn : "btn"}>
                  Log to {c.full_name.split(" ")[0]}
                </SubmitButton>
              </RowForm>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Done({ title, body }: { title: string; body: string }) {
  return (
    <section className="card p-6 sm:p-8">
      <h1 className="page-title text-2xl">{title}</h1>
      <p className="mt-2 text-muted">{body}</p>
      <Link href="/today" className="btn mt-6">
        Back to Today
      </Link>
    </section>
  );
}
