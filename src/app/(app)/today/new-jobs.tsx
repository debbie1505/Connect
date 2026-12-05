import Link from "next/link";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Section } from "@/components/ui";
import { aiConfigured } from "@/lib/ai/claude";
import { jobLine } from "@/lib/job-changes";
import { createClient } from "@/lib/supabase/server";
import { dismissJobChange } from "./job-actions";

const SHOWN = 5;

type Row = {
  id: string;
  old_company: string | null;
  old_role: string | null;
  new_company: string | null;
  new_role: string | null;
  contact: { id: string; full_name: string } | null;
};

/** People in the network who changed jobs (found on a LinkedIn re-import): a natural reason to reach out. */
export async function NewJobs() {
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("job_changes")
    .select("id, old_company, old_role, new_company, new_role, contact:contacts(id, full_name)", { count: "exact" })
    .eq("status", "new")
    .order("created_at", { ascending: false })
    .limit(SHOWN)
    .returns<Row[]>();
  if (error || !data?.length) return null;
  const ai = aiConfigured();
  const more = (count ?? data.length) - data.length;

  return (
    <Section title="New jobs in your network" hint="A congratulations is the easiest reason to get back in touch." flush>
      <ul className="divide-y divide-line">
        {data.map((j, i) =>
          j.contact ? (
            <RowMotion key={j.id}>
              <li data-row tabIndex={-1} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
                <Avatar name={j.contact.full_name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{j.contact.full_name}</p>
                  <p className="text-sm text-muted">
                    Now {jobLine(j.new_role, j.new_company)}
                    {(j.old_role || j.old_company) && <> · was {jobLine(j.old_role, j.old_company)}</>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 max-sm:w-full">
                  <Link
                    href={ai ? `/contacts/${j.contact.id}?draft=congrats:${j.id}` : `/contacts/${j.contact.id}`}
                    className={i === 0 ? primaryBtn : smallBtn}
                  >
                    {ai ? "Draft a congrats" : "Congratulate"}
                  </Link>
                  <RowForm action={dismissJobChange}>
                    <input type="hidden" name="id" value={j.id} />
                    <SubmitButton pendingLabel="Dismissing…" className="btn btn-ghost">
                      Dismiss
                    </SubmitButton>
                  </RowForm>
                </div>
              </li>
            </RowMotion>
          ) : null,
        )}
      </ul>
      {more > 0 && <p className="border-t border-line px-6 py-3 text-sm text-muted">and {more} more</p>}
    </Section>
  );
}
