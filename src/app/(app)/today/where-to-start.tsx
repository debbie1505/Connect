import Link from "next/link";
import { SuggestButton } from "@/components/ai";
import { Avatar, Section } from "@/components/ui";
import { aiConfigured } from "@/lib/ai/claude";
import { aiUsesLeft, SavedSuggestions } from "@/lib/ai/data";
import type { Suggestion } from "@/lib/ai/prompts";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

/**
 * "Where to start": Claude picks up to 3 people to contact first today, and says why. Only on
 * request (it costs an AI use), and kept for the rest of the day. Before that it's a one-line offer,
 * so it never pushes Due today down the page.
 */
export async function WhereToStart() {
  if (!aiConfigured()) return null;
  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const [{ data: profile }, usesLeft] = await Promise.all([
    supabase.from("profiles").select("suggestions, suggestions_day").maybeSingle(),
    aiUsesLeft(supabase, today),
  ]);
  const saved = profile?.suggestions_day === today ? SavedSuggestions.safeParse(profile.suggestions) : null;
  return <WhereToStartView picks={saved?.success ? saved.data : null} usesLeft={usesLeft} />;
}

/** null picks: not asked yet today. */
export function WhereToStartView({ picks, usesLeft }: { picks: Suggestion[] | null; usesLeft: number }) {
  if (!picks) {
    return (
      <section aria-labelledby="where-to-start" className="card flex flex-col gap-4 px-6 py-5">
        <div>
          <h2 id="where-to-start" className="section-title">
            Not sure where to start?
          </h2>
          <p className="mt-1 text-sm text-muted">Claude can look at your asks, check-ins and people to reach, and pick three for today.</p>
        </div>
        <SuggestButton again={false} usesLeft={usesLeft} />
      </section>
    );
  }

  return (
    <Section title="Where to start" hint="Claude's picks for today, best first." flush>
      {picks.length ? (
        <ol className="divide-y divide-line">
          {picks.map((p) => (
            <li key={p.href + p.name} className="flex gap-4 px-6 py-5">
              <Avatar name={p.name} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  <Link href={p.href} className="hover:underline">
                    {p.name}
                  </Link>
                </p>
                <p className="mt-0.5 text-[0.9375rem]">{p.action}</p>
                <p className="mt-1 text-sm text-muted">{p.reason}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="px-6 py-8 text-[0.9375rem] text-muted">Nothing stands out today. Work through Due today and Reconnect below.</p>
      )}
      <div className="border-t border-line bg-bg px-6 py-4">
        <SuggestButton again usesLeft={usesLeft} />
      </div>
    </Section>
  );
}
