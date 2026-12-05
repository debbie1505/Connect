import { deadlineLabel, nextStepLabel, type AskKind, type AskStatus } from "./asks";
import { dayIn, describeDue, formatDay, greeting, hourIn, isValidTimeZone, type Day } from "./dates";

// The daily digest: one short morning email with what's due today. Pure functions only, so the
// rules (when it goes out, what it says) are unit tested; src/lib/digest-send.ts does the I/O.

/** Hours after the chosen hour during which a missed run still sends (the job runs hourly). */
export const DIGEST_GRACE_HOURS = 3;
/** Rows per list in the email. The rest is "and N more". */
export const DIGEST_ROWS = 5;

export type DigestProfile = {
  time_zone: string | null;
  digest_enabled: boolean;
  digest_hour: number;
  digest_sent_on: Day | null;
};

/**
 * The user's local day if their digest should go out now, else null.
 * Due when it's their chosen hour (or up to 3 hours after, in case a run was missed) and today's
 * digest hasn't been sent. Never before the chosen hour, so nobody gets it at 2am.
 */
export function digestDay(profile: DigestProfile, now: Date): Day | null {
  if (!profile.digest_enabled || !isValidTimeZone(profile.time_zone)) return null;
  const hour = hourIn(profile.time_zone, now);
  if (hour < profile.digest_hour || hour >= profile.digest_hour + DIGEST_GRACE_HOURS) return null;
  const today = dayIn(profile.time_zone, now);
  return profile.digest_sent_on === today ? null : today;
}

export type DigestAsk = {
  id: string;
  title: string;
  kind: AskKind;
  status: AskStatus;
  follow_ups: number;
  next_action_on: Day;
  deadline?: Day | null;
  contact: { id: string; full_name: string; company: string | null } | null;
};

export type DigestReconnect = { id: string; full_name: string; company: string | null; next_touch_on: Day };

export type DigestInput = {
  firstName: string | null;
  today: Day;
  /** Local hour it's sent, for the greeting. */
  hour: number;
  /** Open asks with next_action_on on or before today, soonest first. */
  asks: DigestAsk[];
  /** Contacts with next_touch_on on or before today, soonest first. */
  reconnect: DigestReconnect[];
  dailyGoal: number;
  siteUrl: string;
};

export type DigestEmail = { subject: string; text: string; html: string };

/** href opens the person; doneHref asks "did you do it?" (the app confirms; the link changes nothing). */
type Row = { who: string; what: string; when: string; href: string; doneHref: string };

/** The email, or null when nothing is due (no email on a quiet day). */
export function buildDigest(input: DigestInput): DigestEmail | null {
  const { asks, reconnect, today } = input;
  if (!asks.length && !reconnect.length) return null;
  const site = input.siteUrl.replace(/\/+$/, "");

  const askRows: Row[] = asks.map((a) => {
    const name = a.contact?.full_name ?? "Unknown contact";
    return {
      who: a.contact?.company ? `${name} · ${a.contact.company}` : name,
      what: `${nextStepLabel(a)}: ${a.title}${a.deadline ? ` · ${deadlineLabel(a.deadline, today)}` : ""}`,
      when: describeDue(a.next_action_on, today),
      href: a.contact ? `${site}/contacts/${a.contact.id}?tab=asks` : `${site}/today`,
      doneHref: `${site}/today/done?ask=${a.id}`,
    };
  });
  const reconnectRows: Row[] = reconnect.map((c) => ({
    who: c.company ? `${c.full_name} · ${c.company}` : c.full_name,
    what: "Check in",
    when: describeDue(c.next_touch_on, today),
    href: `${site}/contacts/${c.id}`,
    doneHref: `${site}/today/done?contact=${c.id}`,
  }));

  const subject = digestSubject(input);
  const hello = input.firstName ? `${greeting(input.hour)}, ${input.firstName}.` : `${greeting(input.hour)}.`;
  const goal = input.dailyGoal > 0 ? `Your outreach goal today: ${input.dailyGoal} connection requests or messages.` : null;
  const settings = `${site}/settings#email`;
  const today_ = `${site}/today`;

  const sections: { title: string; rows: Row[] }[] = [
    { title: "Asks due", rows: askRows },
    { title: "Reconnect", rows: reconnectRows },
  ].filter((s) => s.rows.length);

  const text = [
    hello,
    "",
    ...sections.flatMap((s) => [
      `${s.title} (${s.rows.length})`,
      ...s.rows.slice(0, DIGEST_ROWS).map((r) => `- ${r.who}: ${r.what} (${r.when})\n  ${r.href}\n  Done it? ${r.doneHref}`),
      ...(s.rows.length > DIGEST_ROWS ? [`  and ${s.rows.length - DIGEST_ROWS} more`] : []),
      "",
    ]),
    ...(goal ? [goal, ""] : []),
    `Open Today: ${today_}`,
    "",
    `You get this email on days something is due. Change the time or turn it off: ${settings}`,
  ].join("\n");

  const html = renderHtml({ hello, day: formatDay(today), sections, goal, todayHref: today_, settings });
  return { subject, text, html };
}

/** "Follow up with Priya Shah, and 2 more things due today" */
export function digestSubject({ asks, reconnect }: Pick<DigestInput, "asks" | "reconnect">): string {
  const total = asks.length + reconnect.length;
  const first = asks[0]
    ? `${firstVerb(asks[0])} ${asks[0].contact?.full_name ?? "an ask"}`
    : `Check in with ${reconnect[0]!.full_name}`;
  if (total === 1) return `${first} today`;
  const rest = total - 1;
  return `${first}, and ${rest} more ${rest === 1 ? "thing" : "things"} due today`;
}

function firstVerb(ask: DigestAsk): string {
  if (ask.status === "planned") return "Send your ask to";
  return "Follow up with";
}

// ─── HTML ────────────────────────────────────────────────────────────────────────────────────────
// Email clients ignore stylesheets and most layout CSS: tables and inline styles only. Colours are
// the app's tokens: ink #18181b, muted #63636b (5.9:1 on white), line #e4e4e7, accent #4f46e5.

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif";

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function renderHtml({
  hello,
  day,
  sections,
  goal,
  todayHref,
  settings,
}: {
  hello: string;
  day: string;
  sections: { title: string; rows: Row[] }[];
  goal: string | null;
  todayHref: string;
  settings: string;
}): string {
  const e = escapeHtml;
  const section = (s: { title: string; rows: Row[] }) => `
          <tr><td style="padding:24px 24px 8px;font:600 15px/1.4 ${FONT};color:#18181b;">${e(s.title)} <span style="font-weight:400;color:#63636b;">(${s.rows.length})</span></td></tr>
          ${s.rows
            .slice(0, DIGEST_ROWS)
            .map(
              (r) => `
          <tr><td style="padding:12px 24px;border-top:1px solid #e4e4e7;">
            <a href="${e(r.href)}" style="font:500 15px/1.4 ${FONT};color:#18181b;text-decoration:none;">${e(r.who)}</a>
            <div style="font:400 14px/1.5 ${FONT};color:#63636b;">${e(r.what)} · ${e(r.when)}</div>
            <a href="${e(r.doneHref)}" style="display:inline-block;margin-top:4px;font:500 14px/1.5 ${FONT};color:#4338ca;">I did it</a>
          </td></tr>`,
            )
            .join("")}
          ${s.rows.length > DIGEST_ROWS ? `<tr><td style="padding:8px 24px 0;font:400 14px/1.5 ${FONT};color:#63636b;">and ${s.rows.length - DIGEST_ROWS} more</td></tr>` : ""}`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(day)}</title></head>
<body style="margin:0;padding:0;background:#fafafa;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafafa;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 4px 16px;font:600 17px/1.4 ${FONT};color:#18181b;">Connect</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:0 0 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="padding:24px 24px 0;font:600 22px/1.3 ${FONT};color:#18181b;">${e(hello)}</td></tr>
          <tr><td style="padding:4px 24px 0;font:400 14px/1.5 ${FONT};color:#63636b;">${e(day)}</td></tr>
          ${sections.map(section).join("")}
          ${goal ? `<tr><td style="padding:24px 24px 0;font:400 14px/1.5 ${FONT};color:#63636b;">${e(goal)}</td></tr>` : ""}
          <tr><td style="padding:24px 24px 0;">
            <a href="${e(todayHref)}" style="display:inline-block;background:#4f46e5;color:#ffffff;font:500 15px/1 ${FONT};text-decoration:none;padding:12px 18px;border-radius:8px;">Open Today</a>
          </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:16px 4px 0;font:400 13px/1.5 ${FONT};color:#63636b;">
          You get this email on days something is due. <a href="${e(settings)}" style="color:#4338ca;">Change the time or turn it off</a>.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
