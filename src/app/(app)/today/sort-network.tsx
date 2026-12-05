import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Section } from "@/components/ui";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { addDays } from "@/lib/dates";
import { companyKey } from "@/lib/grow";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { sortContact } from "./actions";

/** People shown at once: a quick pass, not a chore. */
const AT_ONCE = 3;
/** "Later" brings someone back after this many days. */
export const SORT_LATER_DAYS = 30;

type Row = { id: string; full_name: string; company: string | null; role: string | null };

/**
 * An imported network, sorted a few people at a time: keep in touch, later, or skip.
 * People at companies on the user's Grow list come first (they're the ones who can introduce them).
 */
export async function SortNetwork() {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const laterBefore = addDays(today, -SORT_LATER_DAYS);
  const unsorted = `sort_status.is.null,and(sort_status.eq.later,sorted_at.lt.${laterBefore})`;
  const [people, total, targets] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, full_name, company, role")
      .is("cadence_days", null)
      .or(unsorted)
      .order("connected_on", { ascending: false, nullsFirst: false })
      .limit(60)
      .returns<Row[]>(),
    supabase.from("contacts").select("id", { count: "exact", head: true }).is("cadence_days", null).or(unsorted),
    supabase.from("targets").select("company").in("status", ["queued", "requested"]),
  ]);
  // Before the migration (no sort_status column) the query errors: show nothing.
  if (people.error || !people.data?.length) return null;

  const targetCompanies = new Set((targets.data ?? []).map((t) => companyKey(t.company)).filter(Boolean));
  const atTarget = (r: Row) => targetCompanies.has(companyKey(r.company));
  const rows = [...people.data].sort((a, b) => Number(atTarget(b)) - Number(atTarget(a))).slice(0, AT_ONCE);
  const left = total.count ?? rows.length;

  return (
    <Section
      title="Sort your network"
      hint={`Who do you want to keep in touch with? A few at a time. ${left.toLocaleString()} left to sort.`}
      flush
    >
      <ul className="divide-y divide-line">
        {rows.map((p, i) => (
          <RowMotion key={p.id}>
            <li id={`sort-${p.id}`} data-row tabIndex={-1} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
              <Avatar name={p.full_name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.full_name}</p>
                {(p.role || p.company) && <p className="truncate text-sm text-muted">{[p.role, p.company].filter(Boolean).join(" · ")}</p>}
                {atTarget(p) && <p className="mt-1 text-sm text-accent-ink">Works at a company on your Grow list</p>}
              </div>
              <RowForm action={sortContact} className="flex flex-wrap gap-2 max-sm:w-full">
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton name="choice" value="keep" pendingLabel="Saving…" className={i === 0 ? primaryBtn : smallBtn}>
                  Keep in touch
                </SubmitButton>
                <SubmitButton name="choice" value="later" pendingLabel="Saving…" className="btn btn-ghost">
                  Later
                </SubmitButton>
                <SubmitButton name="choice" value="skip" pendingLabel="Saving…" className="btn btn-ghost">
                  Skip
                </SubmitButton>
              </RowForm>
            </li>
          </RowMotion>
        ))}
      </ul>
    </Section>
  );
}
