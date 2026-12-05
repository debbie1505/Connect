import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { inputClass } from "@/components/form";
import { ArrowLeft } from "@/components/icons";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, PageHeader, SkeletonRows } from "@/components/ui";
import { VillageCompanyCheck } from "@/components/village";
import { companyKey } from "@/lib/grow";
import { normalizeDomain } from "@/lib/village-data";
import { loadWarmPaths } from "../../grow/queue";
import { askForReferral } from "../job-actions";

export const metadata: Metadata = { title: "Start from a job · Conexus" };

type Job = { title: string; company: string; url: string; deadline: string };

const text = (v: string | string[] | undefined, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Found a job you want? Say which, see who you know at the company, and ask one of them for a
 * referral in one press. The URL holds the job (a plain GET form), so the page is linkable.
 */
export default function StartFromJob({ searchParams }: PageProps<"/today/job">) {
  return (
    <div className="max-w-2xl space-y-8">
      <Link href="/today" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Today
      </Link>
      <PageHeader title="Start from a job" description="Found a role you want? See who you know there and ask for a referral." />
      <Suspense fallback={<SkeletonRows rows={3} />}>
        <JobFlow searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function JobFlow({ searchParams }: Pick<PageProps<"/today/job">, "searchParams">) {
  const sp = await searchParams;
  const url = text(sp.url, 2000);
  const job: Job = {
    title: text(sp.title, 200),
    company: text(sp.company, 200),
    url: /^https?:\/\//i.test(url) ? url : "",
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(text(sp.deadline, 10)) ? text(sp.deadline, 10) : "",
  };
  return (
    <>
      <JobForm job={job} />
      {job.company && job.title && <KnownAtCompany job={job} />}
    </>
  );
}

function JobForm({ job }: { job: Job }) {
  return (
    <form className="card flex flex-col gap-4 p-6" key={`${job.title}|${job.company}|${job.url}|${job.deadline}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-title" className="label">
            Job title
          </label>
          <input id="job-title" name="title" required maxLength={200} defaultValue={job.title} placeholder="Software Engineer Intern" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-company" className="label">
            Company
          </label>
          <input id="job-company" name="company" required maxLength={200} defaultValue={job.company} placeholder="Stripe" className={inputClass} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="job-url" className="label">
          Link to the posting <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="job-url" name="url" type="url" maxLength={2000} defaultValue={job.url} placeholder="https://" className={inputClass} />
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="job-deadline" className="label">
            Applications close <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="job-deadline" name="deadline" type="date" defaultValue={job.deadline} className={`${inputClass} w-48`} />
        </div>
        <button className="btn btn-primary btn-lg">
          <Search aria-hidden className="size-4" />
          Who do I know there?
        </button>
      </div>
    </form>
  );
}

async function KnownAtCompany({ job }: { job: Job }) {
  const key = companyKey(job.company);
  const people = key ? ((await loadWarmPaths()).get(key) ?? []) : [];
  const domain = normalizeDomain(job.url ? new URL(job.url).hostname : null);

  return (
    <section aria-labelledby="known-title" className="space-y-4" role="status">
      <h2 id="known-title" className="section-title">
        {people.length
          ? `${people.length} ${people.length === 1 ? "person" : "people"} you know at ${job.company}`
          : `You don't know anyone at ${job.company} yet`}
      </h2>
      {people.length > 0 ? (
        <>
          <p className="text-sm text-muted">
            Ask one for a referral. It goes on Due today with the job link{job.deadline ? ", timed to land before the deadline" : ""}, and you can draft the message
            from their page.
          </p>
          <ul className="card divide-y divide-line">
            {people.slice(0, 20).map((p, i) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <Avatar name={p.full_name} />
                <div className="min-w-0 flex-1">
                  <Link href={`/contacts/${p.id}`} className="font-medium hover:underline">
                    {p.full_name}
                  </Link>
                  {p.role && <p className="truncate text-sm text-muted">{p.role}</p>}
                </div>
                <RowForm action={askForReferral} motion={false}>
                  <input type="hidden" name="contact_id" value={p.id} />
                  <input type="hidden" name="title" value={job.title} />
                  <input type="hidden" name="company" value={job.company} />
                  <input type="hidden" name="job_url" value={job.url} />
                  <input type="hidden" name="deadline" value={job.deadline} />
                  <SubmitButton pendingLabel="Adding…" className={i === 0 ? primaryBtn : smallBtn}>
                    Ask {p.full_name.split(" ")[0]} for a referral
                  </SubmitButton>
                </RowForm>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted">
          Add someone who works there to{" "}
          <Link href="/grow/add" className="font-medium text-accent-ink underline underline-offset-2">
            Grow
          </Link>{" "}
          and connect first, or check Village for a warm intro below.
        </p>
      )}
      {domain && !/linkedin|greenhouse|lever|workday|ashby|indeed|smartrecruiters/i.test(domain) && (
        <VillageCompanyCheck domain={domain} company={job.company} />
      )}
    </section>
  );
}
