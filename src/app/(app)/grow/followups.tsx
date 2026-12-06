import Link from "next/link";
import { primaryBtn, smallBtn } from "@/components/ask-actions";
import { DraftMessage } from "@/components/ai";
import { RowMotion } from "@/components/motion";
import { OpenAndMark } from "@/components/open-and-mark";
import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Empty } from "@/components/ui";
import { addDays, describeAgo } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { advanceConnection } from "./followup-actions";
import { loadAi } from "./queue";

// New connections, from accepted to a first real conversation. Only the last few weeks show:
// past that, the moment has passed and they're simply contacts.

export const FOLLOWUP_WINDOW_DAYS = 30;
/** Thank people within a couple of days of accepting, while they still remember you. */
const THANK_WITHIN_DAYS = 2;

type Row = {
  id: string;
  full_name: string;
  company: string | null;
  role: string | null;
  linkedin_url: string | null;
  contact_id: string;
  connected_on: string;
  thanked_on: string | null;
  chat_invited_on: string | null;
};

type Stage = "thank" | "invite" | "waiting";
const stageOf = (r: Row): Stage => (!r.thanked_on ? "thank" : !r.chat_invited_on ? "invite" : "waiting");

const STAGES: { stage: Stage; title: string; hint: string }[] = [
  { stage: "thank", title: "Say thanks", hint: "A short note within a couple of days of accepting, while they remember you." },
  { stage: "invite", title: "Invite to a chat", hint: "15 to 20 minutes to learn about their work. This is where a connection becomes a relationship." },
  { stage: "waiting", title: "Chat invited", hint: "Mark it when you've talked, or close it if they didn't take you up on it." },
];

/** How many new connections are waiting to be thanked (the Connected tab's count). */
export async function followupsDue(): Promise<number> {
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const { count } = await supabase
    .from("targets")
    .select("id", { count: "exact", head: true })
    .eq("status", "connected")
    .not("contact_id", "is", null)
    .gte("connected_on", addDays(today, -FOLLOWUP_WINDOW_DAYS))
    .is("thanked_on", null)
    .is("followup_closed_on", null);
  return count ?? 0;
}

export async function NewConnections() {
  const [supabase, { today }, ai] = await Promise.all([createClient(), userNow(), loadAi()]);
  const { data } = await supabase
    .from("targets")
    .select("id, full_name, company, role, linkedin_url, contact_id, connected_on, thanked_on, chat_invited_on")
    .eq("status", "connected")
    .not("contact_id", "is", null)
    .gte("connected_on", addDays(today, -FOLLOWUP_WINDOW_DAYS))
    .is("chatted_on", null)
    .is("followup_closed_on", null)
    .order("connected_on")
    .limit(60)
    .returns<Row[]>();
  const rows = data ?? [];
  if (!rows.length) {
    return (
      <Empty>
        When someone accepts your request, they show up here so you can thank them and set up a first chat.
      </Empty>
    );
  }

  // One filled button on the screen: the first row of the first stage shown.
  const firstId = STAGES.flatMap(({ stage }) => rows.filter((r) => stageOf(r) === stage))[0]?.id;
  return (
    <div className="divide-y divide-line">
      {STAGES.map(({ stage, title, hint }) => {
        const list = rows.filter((r) => stageOf(r) === stage);
        if (!list.length) return null;
        return (
          <section key={stage} aria-labelledby={`stage-${stage}`}>
            <div className="bg-bg px-6 py-3">
              <h3 id={`stage-${stage}`} tabIndex={-1} className="font-medium">
                {title} <span className="tabular font-normal text-muted">· {list.length}</span>
              </h3>
              <p className="text-sm text-muted">{hint}</p>
            </div>
            <ul className="divide-y divide-line">
              {list.map((r) => (
                <FollowupRow key={r.id} row={r} stage={stage} today={today} emphasis={r.id === firstId} ai={ai} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function FollowupRow({ row: r, stage, today, emphasis, ai }: { row: Row; stage: Stage; today: string; emphasis: boolean; ai: { usesLeft: number } | null }) {
  const main = emphasis ? primaryBtn : smallBtn;
  const linkedin = r.linkedin_url?.startsWith("https://") ? r.linkedin_url : null;
  const late = stage === "thank" && r.connected_on <= addDays(today, -THANK_WITHIN_DAYS);
  const status =
    stage === "thank"
      ? `Accepted ${describeAgo(r.connected_on, today)}`
      : stage === "invite"
        ? `Thanked ${describeAgo(r.thanked_on!, today)}`
        : `Invited to chat ${describeAgo(r.chat_invited_on!, today)}`;
  const draft =
    stage === "thank"
      ? { value: `welcome:${r.id}`, label: "Thank-you for connecting", button: "Draft a thank-you" }
      : stage === "invite"
        ? { value: `chat:${r.id}`, label: "Invite to a short chat", button: "Draft a chat invite" }
        : null;

  return (
    <RowMotion>
      <li id={`followup-${r.id}`} data-row tabIndex={-1} className="flex gap-4 px-6 py-5">
        <Avatar name={r.full_name} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            <Link href={`/contacts/${r.contact_id}`} className="hover:underline">
              {r.full_name}
            </Link>
          </p>
          {(r.role || r.company) && <p className="text-sm text-muted">{[r.role, r.company].filter(Boolean).join(" at ")}</p>}
          <p className={`mt-1.5 text-sm ${late ? "font-medium text-warn-ink" : "text-muted"}`}>
            {status}
            {late && " · thank them today"}
          </p>
          <RowForm action={advanceConnection} className="mt-4 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} />
            {stage === "thank" &&
              (linkedin ? (
                <OpenAndMark href={linkedin} name="step" value="thanked" className={main}>
                  Thank them on LinkedIn
                </OpenAndMark>
              ) : (
                <SubmitButton name="step" value="thanked" pendingLabel="Saving…" className={main}>
                  I thanked them
                </SubmitButton>
              ))}
            {stage === "invite" && (
              <>
                {linkedin ? (
                  <OpenAndMark href={linkedin} name="step" value="chat_invited" className={main}>
                    Invite them on LinkedIn
                  </OpenAndMark>
                ) : (
                  <SubmitButton name="step" value="chat_invited" pendingLabel="Saving…" className={main}>
                    I invited them
                  </SubmitButton>
                )}
                <SubmitButton name="step" value="chatted" pendingLabel="Saving…" className={smallBtn}>
                  We already talked
                </SubmitButton>
              </>
            )}
            {stage === "waiting" && (
              <SubmitButton name="step" value="chatted" pendingLabel="Saving…" className={main}>
                We talked
              </SubmitButton>
            )}
            <SubmitButton name="step" value="close" pendingLabel="Saving…" className="btn btn-ghost">
              {stage === "thank" ? "Skip" : "Not now"}
            </SubmitButton>
          </RowForm>
          {ai && draft && (
            <div className="mt-2">
              <DraftMessage
                subject="contact"
                id={r.contact_id}
                options={[{ value: draft.value, label: draft.label }]}
                usesLeft={ai.usesLeft}
                label={draft.button}
                ghost
                reach={{ linkedin }}
                sends="Their name, role, company, how you found them, your notes and recent timeline, and your About you (Settings), to Claude, Anthropic's AI. Only when you press Write draft."
              />
            </div>
          )}
        </div>
      </li>
    </RowMotion>
  );
}
