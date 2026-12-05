import type { INTERACTION_KINDS } from "./schemas";

export type InteractionKind = (typeof INTERACTION_KINDS)[number];

export const INTERACTION_LABEL: Record<InteractionKind, string> = {
  message: "Message",
  email: "Email",
  call: "Call",
  meeting: "Meeting / coffee chat",
  event: "Event",
  comment: "Commented on a post",
  connection_request: "Connection request",
  note: "Note",
};

export const CADENCE_OPTIONS = [
  { value: "", label: "No reminders" },
  { value: "14", label: "Every 2 weeks" },
  { value: "30", label: "Every month" },
  { value: "60", label: "Every 2 months" },
  { value: "90", label: "Every 3 months" },
  { value: "180", label: "Every 6 months" },
  { value: "365", label: "Every year" },
];

export function cadenceLabel(days: number | null): string {
  return CADENCE_OPTIONS.find((o) => o.value === String(days ?? ""))?.label ?? `Every ${days} days`;
}
