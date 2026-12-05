import { RowForm } from "@/components/row-form";
import { SubmitButton } from "@/components/submit-button";
import { fillAboutFromProfile } from "@/lib/ai/actions";

/**
 * "Fill this in from your LinkedIn profile": paste a link, Village looks the profile up and Claude
 * writes the headline and blurb. Used in Settings and in first-run setup. Show it only when AI is
 * set up and Village is linked.
 */
export function AboutFill({ status }: { status: "filled" | "not_found" | null }) {
  return (
    <RowForm action={fillAboutFromProfile} motion={false} className="flex flex-col gap-2 rounded-lg bg-subtle px-4 py-4">
      <label htmlFor="own-linkedin" className="label">
        Fill this in from your LinkedIn profile
      </label>
      <div className="flex gap-2 *:min-w-0">
        <input
          id="own-linkedin"
          name="linkedin_url"
          inputMode="url"
          required
          autoComplete="url"
          placeholder="linkedin.com/in/your-name"
          aria-describedby="own-linkedin-hint"
          className="field flex-1 bg-card"
        />
        <SubmitButton pendingLabel="Filling in…" className="btn shrink-0">
          Fill in
        </SubmitButton>
      </div>
      <p id="own-linkedin-hint" className="text-sm text-muted">
        {status === "filled"
          ? "Filled in from your profile. Edit anything below, or paste your link again to redo it. "
          : status === "not_found"
            ? "Village couldn't find that profile last time. Check the link, or write a few lines below. "
            : "Village looks up your profile, and Claude writes the two fields below from it. "}
        Uses 1 AI use. Sends your profile&apos;s headline, jobs and schools and your goals to Claude, Anthropic&apos;s AI, and replaces what&apos;s below.
      </p>
    </RowForm>
  );
}
