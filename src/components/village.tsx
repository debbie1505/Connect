import { SubmitButton } from "@/components/submit-button";
import { Avatar } from "@/components/ui";
import { getVillage, getVillageState } from "@/lib/village";
import { disconnectVillage } from "@/lib/village-actions";
import { villageProblem, type SavedPaths, type VillageProblem } from "@/lib/village-data";

// Village (village.ai) pieces shared by Grow, Today and contact pages. Server components: every
// Village call happens on the server with the user's own Village link (see lib/village.ts).

/** Where the user's Village link stands, with the one action that moves it forward. */
export async function VillageStatus({ result }: { result?: string }) {
  const state = await getVillageState();
  if (state.kind === "off") return null;

  const flash =
    result === "linked" ? (
      <p role="status" className="mb-3 rounded-lg bg-success-soft px-3 py-2 text-sm text-success-ink">
        Village is connected.
      </p>
    ) : result === "error" ? (
      <p role="alert" className="mb-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger-ink">
        Couldn&apos;t connect Village. Try again.
      </p>
    ) : null;

  if (state.kind === "unlinked") {
    return (
      <div className="text-sm">
        {flash}
        <p className="text-muted">
          Village maps who you know across your email, calendar and LinkedIn, then shows who can introduce you to the
          people on your Grow list. Lookups use your own Village credits.
        </p>
        <a href="/auth/village" className="btn btn-primary mt-3 w-full">
          Connect Village
        </a>
      </div>
    );
  }

  const disconnect = (
    <form action={disconnectVillage} className="mt-3">
      <SubmitButton pendingLabel="Disconnecting…" className="btn btn-ghost -ml-3">
        Disconnect
      </SubmitButton>
    </form>
  );

  if (state.kind === "revoked") {
    return (
      <div className="text-sm">
        <p>Village access has ended. Connect it again to see intro paths.</p>
        <a href="/auth/village" className="btn btn-primary mt-3 w-full">
          Reconnect Village
        </a>
      </div>
    );
  }
  if (state.kind === "setup") {
    return (
      <div className="text-sm">
        {flash}
        <p>Connected. Add your network in Village (Google, LinkedIn or a contact list) so it can find intro paths.</p>
        <a href="/auth/village/setup" className="btn btn-primary mt-3 w-full">
          Set up your network
        </a>
        {disconnect}
      </div>
    );
  }
  if (state.kind === "syncing") {
    return (
      <div className="text-sm">
        {flash}
        <p>Connected. Village is still importing your network; intro paths appear once it finishes.</p>
        {disconnect}
      </div>
    );
  }
  if (state.kind === "error") {
    return <p className="text-sm text-muted">Couldn&apos;t reach Village right now. Intro paths will show when it&apos;s back.</p>;
  }
  return (
    <div className="text-sm">
      {flash}
      <p>
        <span className="badge bg-success-soft text-success-ink ring-1 ring-inset ring-success/25">Connected</span>
        {state.email && <span className="ml-2 text-muted">{state.email}</span>}
      </p>
      <p className="mt-2 text-muted">
        Intro paths show under each person on Grow who has a LinkedIn link, and on contact pages. To look up a
        company, enter its website in &ldquo;Who do I know at…&rdquo; on Grow.
      </p>
      {state.needsAttention && (
        <p className="mt-2 text-warn-ink">
          A network source needs reconnecting in Village.{" "}
          <a href="/auth/village/setup" className="link">
            Fix it
          </a>
        </p>
      )}
      {disconnect}
    </div>
  );
}

/** Village's intro paths to one person, as saved on the target. */
export function VillagePaths({ saved }: { saved: SavedPaths }) {
  if (saved.paths.some((p) => p.degree === 1)) {
    return <p className="mt-2 text-xs text-muted">Village says you&apos;re already connected to them.</p>;
  }
  if (!saved.paths.length) return null;
  return (
    <div className="mt-2 rounded-lg border border-line px-3 py-2 text-sm">
      <p className="font-medium">
        {saved.count} intro {saved.count === 1 ? "path" : "paths"} through Village
      </p>
      <ul className="mt-1 space-y-1">
        {saved.paths.map((p, i) => (
          <li key={p.linkedin_url ?? i}>
            <PersonName name={p.name} url={p.linkedin_url} />
            <span className="text-muted">
              {p.strength ? ` · ${p.strength}` : ""}
              {p.via ? ` · via ${p.via}` : ""}
              {p.reason ? ` · ${p.reason}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Who you know at a company, from your Village network. Free (Village's company check). */
export async function VillageCompanyCheck({ domain, company }: { domain: string; company: string }) {
  const village = await getVillage();
  if (!village) return null;
  let check;
  try {
    check = await village.companies.checkPaths(domain, { timeoutMs: 10_000 });
  } catch (error) {
    return <ProblemNote problem={villageProblem(error)} />;
  }
  if (!check.has_paths || !check.people.length) {
    return <p className="text-sm text-muted">Village found no one in your network at {company}.</p>;
  }
  return (
    <div className="text-sm">
      <p className="font-medium">
        {check.count} {check.count === 1 ? "path" : "paths"} into {company}
        {check.score_label && <span className="font-normal text-muted"> · {check.score_label}</span>}
      </p>
      <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
        {check.people.slice(0, 6).map((p, i) => (
          <li key={p.linkedin_url ?? i} className="flex items-center gap-3 px-3 py-2">
            <Avatar name={p.name} />
            <PersonName name={p.name} url={p.linkedin_url} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProblemNote({ problem }: { problem: VillageProblem }) {
  return (
    <p className="text-sm text-warn-ink">
      {problem.message}{" "}
      {problem.url && (
        <a href={problem.url} className="link" {...(problem.url.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          Fix it
        </a>
      )}
    </p>
  );
}

function PersonName({ name, url }: { name: string; url: string | null }) {
  if (!url?.startsWith("https://")) return <span className="font-medium">{name}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">
      {name}
      <span className="sr-only"> (LinkedIn, opens in a new tab)</span>
    </a>
  );
}
