"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { addTransitionType, createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { undoAction } from "@/lib/undo-action";
import { finishRunningMotion, ROW_ACTION } from "./motion";

// One feedback message for the whole app, pinned to the bottom of the screen. The live region is
// always in the page, so screen readers announce each new message; Undo appears when the action
// that produced the message can be taken back. It stays 8 seconds, longer while hovered or focused.

const Notify = createContext<(r: ActionResult) => void>(() => {});
export const useNotify = () => useContext(Notify);

const SHOW_MS = 8000;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ActionResult | null>(null);
  const [held, setHeld] = useState(false);
  const [undoing, startUndo] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((r: ActionResult) => setMsg(r), []);

  useEffect(() => {
    if (!msg || held) return;
    timer.current = setTimeout(() => setMsg(null), msg.ok ? SHOW_MS : SHOW_MS * 1.5);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [msg, held]);

  function undo() {
    const u = msg?.undo;
    if (!u) return;
    finishRunningMotion();
    startUndo(async () => {
      addTransitionType(ROW_ACTION); // the restored row animates back in (components/motion.tsx)
      setMsg(await undoAction(u));
    });
  }

  return (
    <Notify.Provider value={notify}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:bottom-6"
      >
        {msg && (
          <div
            key={msg.at}
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className={`pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl border px-4 py-3 text-[0.9375rem] shadow-[var(--shadow-card)] motion-safe:animate-[feedback-in_220ms_cubic-bezier(0.16,1,0.3,1)] keep-fade motion-reduce:animate-[feedback-fade_150ms_ease-out] ${
              msg.ok ? "border-line bg-card text-ink" : "border-danger/25 bg-danger-soft text-danger-ink"
            }`}
          >
            {msg.ok ? (
              <CircleCheck aria-hidden className="size-5 shrink-0 text-success" />
            ) : (
              <CircleAlert aria-hidden className="size-5 shrink-0" />
            )}
            <span className="min-w-0">{msg.message}</span>
            {msg.undo && (
              <button type="button" onClick={undo} disabled={undoing} className="link shrink-0 rounded px-1">
                {undoing ? "Undoing…" : "Undo"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMsg(null)}
              aria-label="Dismiss"
              className="-mr-1 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-subtle hover:text-ink"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        )}
      </div>
    </Notify.Provider>
  );
}
