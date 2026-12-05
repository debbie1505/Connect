import { addDays, daysBetween, formatDay, type Day } from "./dates";

export const ASK_KINDS = ["referral", "intro", "advice", "partnership", "hire", "other"] as const;
export type AskKind = (typeof ASK_KINDS)[number];
export type AskStatus = "planned" | "asked" | "following_up" | "won" | "declined";

export const ASK_KIND_LABEL: Record<AskKind, string> = {
  referral: "Referral",
  intro: "Intro",
  advice: "Advice",
  partnership: "Partnership",
  hire: "Hire",
  other: "Ask",
};

/**
 * Follow-up rhythm. Common networking advice: give people about a week, follow up at most twice,
 * then let it go gracefully. Wait 5 days after the first ask, then 7 days after each follow-up.
 */
export const FIRST_WAIT_DAYS = 5;
export const FOLLOW_UP_WAIT_DAYS = 7;
export const MAX_FOLLOW_UPS = 2;
export const SNOOZE_DAYS = 3;

/** With a deadline: send the ask at least a week before it, and follow up at least 3 days before. */
export const ASK_LEAD_DAYS = 7;
export const FOLLOW_UP_LEAD_DAYS = 3;

/**
 * Moves an ask's next step earlier when its deadline needs it, never later and never before
 * today. An overdue step stays overdue (it's already as early as it gets). Closed asks unchanged.
 */
export function fitDeadline(next: Day | null, deadline: Day | null, status: AskStatus, today: Day): Day | null {
  if (!next || !deadline || status === "won" || status === "declined") return next;
  const latest = addDays(deadline, -(status === "planned" ? ASK_LEAD_DAYS : FOLLOW_UP_LEAD_DAYS));
  const notBeforeToday = latest < today ? today : latest;
  return notBeforeToday < next ? notBeforeToday : next;
}

/** "Deadline Tuesday, December 15", or "Deadline passed" once it's gone. */
export function deadlineLabel(deadline: Day, today: Day): string {
  const days = daysBetween(today, deadline);
  if (days < 0) return "Deadline passed";
  if (days === 0) return "Deadline today";
  if (days === 1) return "Deadline tomorrow";
  return days <= 14 ? `Deadline in ${days} days` : `Deadline ${formatDay(deadline)}`;
}

export type AskOp = "sent" | "followed_up" | "snooze" | "won" | "declined";

type AskState = { status: AskStatus; follow_ups: number };

export type AskUpdate = {
  status: AskStatus;
  follow_ups: number;
  next_action_on: Day | null;
  closed: boolean;
  /** Interaction to add to the contact's timeline, if any. */
  log: { kind: "message" | "note"; summary: string } | null;
};

/** The state machine for an ask: what each button on the Today page does. */
export function applyAskOp(ask: AskState, op: AskOp, today: Day, title: string): AskUpdate {
  switch (op) {
    case "sent":
      return {
        status: "asked",
        follow_ups: ask.follow_ups,
        next_action_on: addDays(today, FIRST_WAIT_DAYS),
        closed: false,
        log: { kind: "message", summary: `Asked: ${title}` },
      };
    case "followed_up":
      return {
        status: "following_up",
        follow_ups: ask.follow_ups + 1,
        next_action_on: addDays(today, FOLLOW_UP_WAIT_DAYS),
        closed: false,
        log: { kind: "message", summary: `Followed up: ${title}` },
      };
    case "snooze":
      return { ...ask, next_action_on: addDays(today, SNOOZE_DAYS), closed: false, log: null };
    case "won":
      return {
        status: "won",
        follow_ups: ask.follow_ups,
        next_action_on: null,
        closed: true,
        log: { kind: "note", summary: `Got it: ${title}` },
      };
    case "declined":
      return {
        status: "declined",
        follow_ups: ask.follow_ups,
        next_action_on: null,
        closed: true,
        log: { kind: "note", summary: `Closed without a yes: ${title}` },
      };
  }
}

/** What the next step for an ask is, in words, for the Today list. */
export function nextStepLabel(ask: AskState): string {
  if (ask.status === "planned") return "Send the ask";
  if (ask.follow_ups >= MAX_FOLLOW_UPS) return "No reply after 2 follow-ups. Close it or try once more";
  return ask.follow_ups === 0 ? "Follow up" : `Follow up again (${ask.follow_ups} sent)`;
}

export type WaitStatus = {
  /** Days the ask has been waiting since it was sent (or 0 if it hasn't been sent yet). */
  waited: number;
  /** Days it should wait before the next follow-up: 5 after the ask, 7 after a follow-up, 0 if unsent. */
  mark: number;
  /** Days past the mark (0 when on time). */
  over: number;
};

/**
 * How long an ask has been waiting for a reply, against the wait before the next follow-up is due.
 * Derived from next_action_on, which applyAskOp sets to "sent day + wait": waited = wait − days left.
 * A snooze pushes next_action_on later, so waited can drop below zero; it's clamped.
 */
export function waitStatus(ask: { status: AskStatus; follow_ups: number; next_action_on: Day }, today: Day): WaitStatus {
  const daysLeft = daysBetween(today, ask.next_action_on);
  if (ask.status === "planned") {
    return { waited: 0, mark: 0, over: Math.max(0, -daysLeft) };
  }
  const mark = ask.follow_ups === 0 ? FIRST_WAIT_DAYS : FOLLOW_UP_WAIT_DAYS;
  const waited = Math.max(0, mark - daysLeft);
  return { waited, mark, over: Math.max(0, waited - mark) };
}
