import { CalendarClock } from "lucide-react";
import { daysBetween } from "@/lib/dates";
import { deadlineLabel } from "@/lib/asks";

/** An ask's deadline, amber when it's 3 days away or less (amber = due, DESIGN.md). */
export function Deadline({ deadline, today }: { deadline: string; today: string }) {
  const soon = daysBetween(today, deadline) <= 3;
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${soon ? "font-medium text-warn-ink" : "text-muted"}`}>
      <CalendarClock aria-hidden className="size-3.5" />
      {deadlineLabel(deadline, today)}
    </span>
  );
}
