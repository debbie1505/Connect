// First-run setup: the steps, the goals people can pick, and when chosen people first show up.

export const STEPS = [
  { id: "you", title: "About you" },
  { id: "profile", title: "Your profile" },
  { id: "network", title: "Your network" },
  { id: "people", title: "First people" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export function stepFrom(raw: unknown): StepId {
  return STEPS.find((s) => s.id === raw)?.id ?? "you";
}

export function stepIndex(id: StepId): number {
  return STEPS.findIndex((s) => s.id === id);
}

/** Link to the step after `id`, or null after the last one. */
export function nextStepHref(id: StepId): string | null {
  const next = STEPS[stepIndex(id) + 1];
  return next ? `/welcome?step=${next.id}` : null;
}

export function prevStepHref(id: StepId): string | null {
  const prev = STEPS[stepIndex(id) - 1];
  return prev ? `/welcome?step=${prev.id}` : null;
}

/** What people use Conexus for. Stored in profiles.goals; AI drafts read them. */
export const GOALS = [
  { value: "job_search", label: "Find a job or internship", hint: "Referrals, intros and coffee chats" },
  { value: "mentorship", label: "Find mentors", hint: "People a few steps ahead of you" },
  { value: "stay_in_touch", label: "Keep in touch", hint: "With people you already know" },
  { value: "clients", label: "Win clients", hint: "For freelance work or a business" },
  { value: "hiring", label: "Hire people", hint: "Find and reach candidates" },
] as const;

export const GOAL_VALUES = GOALS.map((g) => g.value) as [string, ...string[]];

export const DAILY_GOAL_OPTIONS = [3, 5, 10] as const;

/** How many people the last step offers to put on Today. */
export const FIRST_PEOPLE_MAX = 12;
/** First check-ins per day, so Today starts with a couple of people and not all of them at once. */
export const FIRST_PEOPLE_PER_DAY = 2;

/** Days from today for each chosen person's first check-in: 0, 0, 1, 1, 2, 2, … */
export function firstTouchOffsets(count: number, perDay = FIRST_PEOPLE_PER_DAY): number[] {
  return Array.from({ length: count }, (_, i) => Math.floor(i / perDay));
}
