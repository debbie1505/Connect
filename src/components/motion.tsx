import { ViewTransition, type ReactNode } from "react";

// Motion in Connect explains one thing: a list changed because you acted on it. Every animation
// here is keyed to the "row-action" transition type, which RowForm and Undo add to their
// transitions, so navigations, streaming and refreshes stay instant. CSS lives in globals.css
// (search "view transitions").

export const ROW_ACTION = "row-action";

const onRowAction = (cls: string) => ({ [ROW_ACTION]: cls, default: "none" });

/**
 * Call before starting a row action: if a row is still animating, jump it to its end so the new
 * action responds at once instead of waiting for the old animation to finish.
 */
export function finishRunningMotion() {
  (document as Document & { activeViewTransition?: { skipTransition(): void } | null }).activeViewTransition?.skipTransition();
}

/** One row of a list: leaves when it's done, comes back on Undo, slides when a neighbour goes. */
export function RowMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={onRowAction("row-enter")} exit={onRowAction("row-exit")} update={onRowAction("row-move")} default="none">
      {children}
    </ViewTransition>
  );
}

/** A card whose height changes when its rows change, so it (and what's below it) moves with them. */
export function BlockMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={onRowAction("row-enter")} exit={onRowAction("row-exit")} update={onRowAction("block-resize")} default="none">
      {children}
    </ViewTransition>
  );
}
