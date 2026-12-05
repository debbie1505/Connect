import type { Metadata } from "next";
import { Wordmark } from "@/components/brand";
import { FeedbackProvider } from "@/components/feedback";
import { SubmitButton } from "@/components/submit-button";
import { TimezoneSync } from "@/components/timezone-sync";
import { finishSetup } from "./actions";

export const metadata: Metadata = { title: "Set up Connect" };

// First-run setup: no sidebar, one column, one step at a time. "Skip setup" is always one click away.
export default function WelcomeLayout({ children }: LayoutProps<"/welcome">) {
  return (
    <div className="flex flex-1 flex-col">
      <TimezoneSync />
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-4 px-5 sm:px-10">
          <Wordmark href="/welcome" />
          <form action={finishSetup}>
            <SubmitButton pendingLabel="Skipping…" className="btn btn-ghost -mr-3">
              Skip setup
            </SubmitButton>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-10 sm:py-14">
        <FeedbackProvider>{children}</FeedbackProvider>
      </main>
    </div>
  );
}
