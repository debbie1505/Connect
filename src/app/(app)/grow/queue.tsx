import Link from "next/link";
import { cache } from "react";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Empty } from "@/components/ui";
import { ProblemNote, VillageCompanyCheck, VillagePaths } from "@/components/village";
import { describeAgo } from "@/lib/dates";
import { companyKey, warmPathsByCompany, warmPathsFor, type PathContact, type TargetStatus } from "@/lib/grow";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { normalizeDomain, type SavedPaths } from "@/lib/village-data";
import { updateTarget } from "./actions";
import { withVillagePaths } from "./village-paths";

export type TargetRow = {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  linkedin_url: string | null;
  why: string | null;
  status: TargetStatus;
  requested_on: string | null;
  contact_id: string | null;
  company_domain: string | null;
  village_paths: SavedPaths | null;
  village_checked_at: string | null;
};

const TARGET_COLUMNS =
  "id, full_name, company, role, linkedin_url, why, status, requested_on, contact_id, company_domain, village_paths, village_checked_at";

/**
 * Everyone you know who has a company, grouped for warm paths. cache() runs it once per request,
 * so the queue sections and the company lookup share one query.
 */
export const loadWarmPaths = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, full_name, role, company, last_touch_at")
    .not("company", "is", null)
    .limit(5000)
    .returns<PathContact[]>();
  return warmPathsByCompany(data ?? []);
});

export async function loadTargets(status: TargetStatus, limit = 100) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("targets")
    .select(TARGET_COLUMNS)
    .eq("status", status)
    .order(status === "connected" ? "updated_at" : "created_at", { ascending: status !== "connected" })
    .limit(limit)
    .returns<TargetRow[]>();
  return data ?? [];
}

// ─── Queue sections ───────────────────────────────────────────────────────────

export async function QueuedTargets() {
  const [queued, paths] = await Promise.all([loadTargets("queued"), loadWarmPaths()]);
  if (!queued.length) {
    return <Empty>Your queue is empty. Add someone you&apos;d like to meet, with the reason why.</Empty>;
  }
  const { targets, problem } = await withVillagePaths(queued);
  return (
    <>
      {problem && (
        <div className="border-b border-line px-5 py-3">
          <ProblemNote problem={problem} />
        </div>
      )}
      <TargetList targets={targets} paths={paths} />
    </>
  );
}

export async function RequestedTargets() {
  const [requested, paths, { today }] = await Promise.all([loadTargets("requested"), loadWarmPaths(), userNow()]);
  if (!requested.length) {
    return <Empty>No requests waiting. When you send someone a request, mark it here and it moves to this list.</Empty>;
  }
  const { targets } = await withVillagePaths(requested);
  return <TargetList targets={targets} paths={paths} today={today} />;
}

export async function ConnectedTargets() {
  const targets = await loadTargets("connected", 5);
  if (!targets.length) return <Empty>People who accept your requests are saved as contacts and listed here.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {targets.map((t) => (
        <li key={t.id} className="flex items-center gap-3 px-5 py-3">
          <Avatar name={t.full_name} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {t.contact_id ? (
                <Link href={`/contacts/${t.contact_id}`} className="hover:underline">
                  {t.full_name}
                </Link>
              ) : (
                t.full_name
              )}
            </p>
            <p className="text-sm text-muted">{[t.role, t.company].filter(Boolean).join(" at ") || "Saved as a contact"}</p>
          </div>
          <span className="badge bg-success-soft text-success-ink ring-1 ring-inset ring-success/25">Connected</span>
        </li>
      ))}
    </ul>
  );
}

export function TargetList({
  targets,
  paths,
  today,
  compact = false,
}: {
  targets: TargetRow[];
  paths: Map<string, PathContact[]>;
  today?: string;
  /** Today's card: fewer details, only the main action. */
  compact?: boolean;
}) {
  return (
    <ul className="divide-y divide-line">
      {targets.map((t) => (
        <li key={t.id} className="flex gap-3.5 px-5 py-4">
          <Avatar name={t.full_name} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {t.linkedin_url ? (
                <a href={t.linkedin_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  {t.full_name}
                  <span className="sr-only"> (LinkedIn profile, opens in a new tab)</span>
                </a>
              ) : (
                t.full_name
              )}
            </p>
            {(t.role || t.company) && <p className="text-sm text-muted">{[t.role, t.company].filter(Boolean).join(" at ")}</p>}
            {t.why && !compact && <p className="mt-1 text-sm">{t.why}</p>}
            {t.status === "requested" && t.requested_on && today && (
              <p className="mt-1 text-xs text-muted">Request sent {describeAgo(t.requested_on, today)}</p>
            )}
            {!compact && <WarmPaths people={warmPathsFor(t, paths)} company={t.company} />}
            {!compact && t.village_paths && <VillagePaths saved={t.village_paths} />}
            <TargetActions id={t.id} status={t.status} compact={compact} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "You know 2 people at Stripe: Maya Chen, Ben Ortiz" with links, or nothing. */
function WarmPaths({ people, company }: { people: PathContact[]; company: string | null }) {
  if (!people.length || !company) return null;
  const shown = people.slice(0, 3);
  return (
    <div className="mt-2 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-ink">
      <span className="font-medium">
        You know {people.length} {people.length === 1 ? "person" : "people"} at {company}:
      </span>{" "}
      {shown.map((p, i) => (
        <span key={p.id}>
          {i > 0 && ", "}
          <Link href={`/contacts/${p.id}`} className="underline underline-offset-2 hover:no-underline">
            {p.full_name}
          </Link>
        </span>
      ))}
      {people.length > shown.length && (
        <>
          {" "}
          and{" "}
          <Link href={`/grow?company=${encodeURIComponent(company)}`} className="underline underline-offset-2 hover:no-underline">
            {people.length - shown.length} more
          </Link>
        </>
      )}
      . Ask for an intro.
    </div>
  );
}

function TargetActions({ id, status, compact }: { id: string; status: TargetStatus; compact: boolean }) {
  return (
    <form action={updateTarget} className="mt-3 flex flex-wrap gap-2">
      <input type="hidden" name="id" value={id} />
      {status === "queued" && (
        <SubmitButton name="op" value="requested" pendingLabel="Saving…" className={primaryBtn}>
          I sent a request
        </SubmitButton>
      )}
      {(status === "queued" || status === "requested") && (
        <SubmitButton name="op" value="connected" pendingLabel="Saving…" className={status === "requested" ? primaryBtn : smallBtn}>
          They accepted
        </SubmitButton>
      )}
      {!compact && status === "requested" && (
        <SubmitButton name="op" value="requeue" pendingLabel="Saving…" className={smallBtn}>
          Move back to queue
        </SubmitButton>
      )}
      {!compact && (
        <SubmitButton name="op" value="drop" pendingLabel="Removing…" className="btn btn-ghost">
          Remove
        </SubmitButton>
      )}
    </form>
  );
}

// ─── Who do I know at…? ───────────────────────────────────────────────────────

export async function CompanyLookup({ company }: { company: string }) {
  // A website ("stripe.com") also searches the user's Village network.
  const domain = normalizeDomain(company);
  if (domain) {
    return (
      <>
        <LocalLookup company={domain.split(".")[0]} />
        <div className="mt-4">
          <VillageCompanyCheck domain={domain} company={domain} />
        </div>
      </>
    );
  }
  return <LocalLookup company={company} />;
}

async function LocalLookup({ company }: { company: string }) {
  const key = companyKey(company);
  if (!key) return null;
  const paths = await loadWarmPaths();
  const people = paths.get(key) ?? [];
  if (!people.length) {
    return (
      <p className="mt-4 text-sm text-muted" role="status">
        You don&apos;t know anyone at {company} yet. Add someone there to your queue.
      </p>
    );
  }
  return (
    <div className="mt-4" role="status">
      <p className="text-sm font-medium">
        {people.length} {people.length === 1 ? "person" : "people"} at {company}
      </p>
      <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
        {people.slice(0, 20).map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
            <Avatar name={p.full_name} />
            <div className="min-w-0">
              <Link href={`/contacts/${p.id}`} className="text-sm font-medium hover:underline">
                {p.full_name}
              </Link>
              {p.role && <p className="truncate text-xs text-muted">{p.role}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
