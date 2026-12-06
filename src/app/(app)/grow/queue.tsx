import Link from "next/link";
import { cache } from "react";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { DraftMessage } from "@/components/ai";
import { OpenAndMark } from "@/components/open-and-mark";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Empty } from "@/components/ui";
import { RowMotion } from "@/components/motion";
import { RowForm } from "@/components/row-form";
import { ProblemNote, VillageCompanyCheck } from "@/components/village";
import { aiConfigured } from "@/lib/ai/claude";
import { aiUsesLeft } from "@/lib/ai/data";
import { addDays, describeAgo } from "@/lib/dates";
import { companyKey, warmPathsByCompany, warmPathsFor, type PathContact, type TargetStatus } from "@/lib/grow";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { normalizeDomain, type SavedPaths, type VillagePath } from "@/lib/village-data";
import { withVillagePaths } from "./village-paths";
import { askForIntro, updateTarget } from "./actions";

/** A connection request with no answer after this many days is due for a follow-up (or a move on). */
const STALE_REQUEST_DAYS = 14;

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

// ─── The lists ────────────────────────────────────────────────────────────────

export async function QueuedTargets() {
  const [queued, paths] = await Promise.all([loadTargets("queued"), loadWarmPaths()]);
  if (!queued.length) {
    return (
      <Empty>
        No one here yet.{" "}
        <Link href="/grow/add" className="link">
          Add someone you&apos;d like to meet
        </Link>
        , with the reason why.
      </Empty>
    );
  }
  const [{ targets, problem }, ai] = await Promise.all([withVillagePaths(queued), loadAi()]);
  return (
    <>
      {problem && (
        <div className="border-b border-line px-6 py-4">
          <ProblemNote problem={problem} />
        </div>
      )}
      <TargetList targets={targets} paths={paths} ai={ai} />
    </>
  );
}

export async function RequestedTargets() {
  const [requested, paths, { today }] = await Promise.all([loadTargets("requested"), loadWarmPaths(), userNow()]);
  if (!requested.length) {
    return <Empty>No requests waiting. When you mark a request as sent on To reach, it moves here.</Empty>;
  }
  const { targets } = await withVillagePaths(requested);
  return <TargetList targets={targets} paths={paths} today={today} />;
}

const CONNECTED_SHOWN = 50;

export async function ConnectedTargets() {
  const targets = await loadTargets("connected", CONNECTED_SHOWN);
  if (!targets.length) return <Empty>People who accept your requests are saved as contacts and listed here.</Empty>;
  return (
    <>
      <ul className="divide-y divide-line">
        {targets.map((t) => (
          <li key={t.id} className="flex items-center gap-4 px-6 py-4">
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
      {targets.length === CONNECTED_SHOWN && (
        <p className="border-t border-line bg-bg px-6 py-4 text-sm text-muted">
          Showing your {CONNECTED_SHOWN} most recent connections. Everyone is in{" "}
          <Link href="/contacts?sort=added" className="link">
            Contacts
          </Link>
          .
        </p>
      )}
    </>
  );
}

/** AI drafting, when the server has it: how many uses the user has left today. */
export async function loadAi(): Promise<{ usesLeft: number } | null> {
  if (!aiConfigured()) return null;
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  return { usesLeft: await aiUsesLeft(supabase, today) };
}

export function TargetList({
  targets,
  paths,
  today,
  compact = false,
  ai = null,
}: {
  targets: TargetRow[];
  paths: Map<string, PathContact[]>;
  today?: string;
  /** AI drafting for connection notes (queued rows only). */
  ai?: { usesLeft: number } | null;
  /** Today's outreach card: fewer details, only the main action. */
  compact?: boolean;
}) {
  return (
    <ul className="divide-y divide-line">
      {targets.map((t, i) => {
        // One filled button per list, on the top row: the accent marks "do this next", not every row.
        const emphasis = i === 0;
        const known = compact ? [] : warmPathsFor(t, paths);
        const village = compact ? [] : (t.village_paths?.paths ?? []).filter((p) => p.degree > 1);
        const warm = known.length + village.length > 0;
        return (
          <RowMotion key={t.id}>
            <li id={`target-${t.id}`} data-row tabIndex={-1} className={`flex gap-4 px-6 ${compact ? "py-4" : "py-5"}`}>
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
                {t.why && !compact && <p className="mt-1.5 text-[0.9375rem]">{t.why}</p>}
                {t.status === "requested" && t.requested_on && today && (
                  // After two weeks with no answer it's time to act (follow up, or move on): amber, like any due state.
                  <p className={`mt-1.5 text-sm ${t.requested_on <= addDays(today, -STALE_REQUEST_DAYS) ? "font-medium text-warn-ink" : "text-muted"}`}>
                    Request sent {describeAgo(t.requested_on, today)}
                    {t.requested_on <= addDays(today, -STALE_REQUEST_DAYS) && " · no reply yet"}
                  </p>
                )}
                {t.village_paths?.paths.some((p) => p.degree === 1) && !compact && (
                  <p className="mt-1.5 text-sm text-muted">Village says you&apos;re already connected to them.</p>
                )}
                {warm && <Introducers target={t} known={known} village={village} total={t.village_paths?.count ?? 0} emphasis={emphasis} />}
                <TargetActions id={t.id} status={t.status} compact={compact} warm={warm} emphasis={emphasis} linkedin={t.linkedin_url} />
                {ai && t.status === "queued" && !compact && (
                  <div className="mt-2">
                    <DraftMessage
                      subject="target"
                      id={t.id}
                      options={[{ value: "note", label: "Connection note" }]}
                      usesLeft={ai.usesLeft}
                      label="Draft a connection note"
                      ghost
                      reach={{ linkedin: t.linkedin_url }}
                      sends="Their name, role and company, your reason for meeting them and your About you (Settings), to Claude, Anthropic's AI. Only when you press Write draft."
                    />
                  </div>
                )}
              </div>
            </li>
          </RowMotion>
        );
      })}
    </ul>
  );
}

/** Plain words for Village's strength labels. */
const STRENGTH: Record<string, string> = {
  Excellent: "Very strong",
  "Very Good": "Strong",
  Good: "Good",
  Okay: "Some",
  Maybe: "Weak",
};

/**
 * Who can introduce you: your own contacts at their company, then Village's paths, in one panel.
 * Each person has an "Ask for an intro" button that adds the intro ask to Today.
 */
function Introducers({
  target,
  known,
  village,
  total,
  emphasis,
}: {
  target: TargetRow;
  known: PathContact[];
  village: VillagePath[];
  total: number;
  emphasis: boolean;
}) {
  const shownKnown = known.slice(0, 3);
  return (
    // The warm intro is the main action on this row, so the panel carries the accent (indigo wash,
    // indigo-tinted secondary text) while the rest of the row stays neutral.
    <div className="mt-4 rounded-lg bg-accent-soft px-4 py-3 ring-1 ring-inset ring-accent/15">
      <p className="text-sm font-medium text-accent-ink">Who can introduce you</p>
      <ul className="mt-2 space-y-2.5">
        {shownKnown.map((p, i) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div className="min-w-0 text-[0.9375rem]">
              <Link href={`/contacts/${p.id}`} className="font-medium hover:underline">
                {p.full_name}
              </Link>
              <span className="block text-sm text-accent-muted">
                Your contact{p.role ? ` · ${p.role}` : ""}
                {target.company ? ` at ${target.company}` : ""}
              </span>
            </div>
            <IntroButton target={target.id} field="contact" value={p.id} name={p.full_name} primary={emphasis && i === 0} />
          </li>
        ))}
        {village.map((p, i) => (
          <li key={`v${i}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div className="min-w-0 text-[0.9375rem]">
              {p.linkedin_url?.startsWith("https://") ? (
                <a href={p.linkedin_url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">
                  {p.name}
                  <span className="sr-only"> (LinkedIn, opens in a new tab)</span>
                </a>
              ) : (
                <span className="font-medium">{p.name}</span>
              )}
              <span className="block text-sm text-accent-muted">
                Through Village{p.strength ? ` · ${STRENGTH[p.strength] ?? p.strength} connection` : ""}
                {p.via ? ` · via ${p.via}` : ""}
                {p.reason ? ` · ${p.reason}` : ""}
              </span>
            </div>
            <IntroButton
              target={target.id}
              field="path"
              value={String(target.village_paths!.paths.indexOf(p))}
              name={p.name}
              primary={emphasis && !shownKnown.length && i === 0}
            />
          </li>
        ))}
      </ul>
      {(known.length > shownKnown.length || total > village.length) && (
        <p className="mt-3 text-sm text-accent-muted">
          {known.length > shownKnown.length && target.company && (
            <>
              <Link href={`/grow/find?company=${encodeURIComponent(target.company)}`} className="link">
                {known.length - shownKnown.length} more of your contacts at {target.company}
              </Link>
              {total > village.length ? " · " : ""}
            </>
          )}
          {total > village.length && `Village found ${total} paths in all; these are the strongest.`}
        </p>
      )}
    </div>
  );
}

/** The best introducer gets the filled button: a warm intro beats a cold request. */
function IntroButton({
  target,
  field,
  value,
  name,
  primary,
}: {
  target: string;
  field: "contact" | "path";
  value: string;
  name: string;
  primary: boolean;
}) {
  const first = name.split(/\s+/)[0] || name;
  return (
    <RowForm action={askForIntro}>
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name={field} value={value} />
      <SubmitButton pendingLabel="Adding…" className={primary ? primaryBtn : "btn bg-card"}>
        Ask {first} for an intro
      </SubmitButton>
    </RowForm>
  );
}

function TargetActions({
  id,
  status,
  compact,
  warm,
  emphasis,
  linkedin,
}: {
  id: string;
  status: TargetStatus;
  compact: boolean;
  warm: boolean;
  emphasis: boolean;
  linkedin: string | null;
}) {
  // With someone who can introduce you, the intro is the main action; a cold request is the fallback.
  const main = emphasis && !warm ? primaryBtn : smallBtn;
  const sendClass = main;
  return (
    <RowForm action={updateTarget} className="mt-4 flex flex-wrap gap-2">
      <input type="hidden" name="id" value={id} />
      {status === "queued" &&
        (linkedin?.startsWith("https://") ? (
          // Opens their profile to send the request and records it in the same press (Undo if not sent).
          <OpenAndMark href={linkedin} name="op" value="requested" className={compact ? smallBtn : sendClass}>
            {warm ? "Send a request myself" : "Send a request on LinkedIn"}
          </OpenAndMark>
        ) : (
          <SubmitButton name="op" value="requested" pendingLabel="Saving…" className={compact ? smallBtn : sendClass}>
            {warm ? "I sent a request myself" : "I sent a request"}
          </SubmitButton>
        ))}
      {!compact && (status === "queued" || status === "requested") && (
        <SubmitButton name="op" value="connected" pendingLabel="Saving…" className={status === "requested" ? main : smallBtn}>
          They accepted
        </SubmitButton>
      )}
      {!compact && status === "requested" && (
        <SubmitButton name="op" value="requeue" pendingLabel="Saving…" className={smallBtn}>
          Move back to To reach
        </SubmitButton>
      )}
      {!compact && (
        <SubmitButton name="op" value="drop" pendingLabel="Removing…" className="btn btn-ghost">
          Remove
        </SubmitButton>
      )}
    </RowForm>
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
