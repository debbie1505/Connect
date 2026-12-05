import Link from "next/link";
import { Wordmark } from "@/components/brand";

const PILLARS: { title: string; body: string; later?: boolean }[] = [
  {
    title: "Every person, every touchpoint",
    body: "One profile per contact with the full history: messages, coffee chats, events, and what you talked about.",
  },
  {
    title: "Asks that don't go stale",
    body: "Track referral and intro requests from first message to thank-you, with follow-ups scheduled for you.",
  },
  {
    title: "A network that keeps growing",
    body: "Daily goals, a queue of people to meet, and warm paths through the people you already know.",
    later: true,
  },
  {
    title: "Never start from a blank message",
    body: "AI drafts notes and follow-ups from your shared history, and tells you who to reach out to next.",
    later: true,
  },
];

// An illustration of the Today page: sample lanes, days waited against the follow-up mark.
const SAMPLE = [
  { who: "Maya · Stripe", ask: "Referral", waited: 7, mark: 5 },
  { who: "Jordan · Figma", ask: "Intro", waited: 5, mark: 5 },
  { who: "Priya · Vanguard", ask: "Advice", waited: 2, mark: 5 },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="lane-band bg-track text-white">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-10">
          <Wordmark href="/" className="text-white" />
          <Link href="/login" className="ml-auto text-[15px] font-semibold text-white hover:underline">
            Sign in
          </Link>
        </nav>
      </header>

      <main id="main" className="flex-1">
        {/* Track red owns the first viewport: the hero is the track itself. */}
        <section className="on-track bg-track text-white">
          <div className="mx-auto grid max-w-6xl items-end gap-12 px-5 pb-16 pt-14 sm:px-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pb-20 lg:pt-20">
            <div>
              <h1 className="display text-[clamp(3rem,8vw,6rem)] leading-[0.9] text-balance">
                Your whole professional network, in one place.
              </h1>
              <p className="mt-6 max-w-xl text-lg text-white">
                Stop managing relationships across LinkedIn, your inbox, spreadsheets and memory. Connect keeps track
                of who you know, what you discussed, and who to reach out to next.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link href="/signup" className="btn btn-lg border-white bg-white text-ink hover:bg-paper">
                  Get started free
                </Link>
                <Link href="/login" className="font-semibold text-white underline-offset-4 hover:underline">
                  I already have an account
                </Link>
              </div>
            </div>

            <figure className="bg-card p-5 text-ink sm:p-6" aria-labelledby="sample-caption">
              <figcaption id="sample-caption" className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                <span className="sheet-title">Due today</span>
                <span className="text-xs text-muted">Example</span>
              </figcaption>
              <ol>
                {SAMPLE.map((s, i) => {
                  const over = s.waited > s.mark;
                  return (
                    <li key={s.who} className={`grid grid-cols-[2rem_minmax(0,1fr)_3rem] items-center gap-3 border-b border-line py-3 ${over ? "bg-track-tint" : ""}`}>
                      <span className="clock-md text-center text-track" aria-hidden>
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {s.who} <span className="font-normal text-muted">· {s.ask}</span>
                        </p>
                        <div className="relative mt-2 h-3" aria-hidden>
                          <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-line-soft" />
                          <div className={`absolute left-0 top-1/2 h-2 -translate-y-1/2 ${over ? "bg-track" : "bg-ink"}`} style={{ width: `${(s.waited / 8) * 100}%` }} />
                          <div className="absolute top-0 h-3 w-px bg-track" style={{ left: `${(s.mark / 8) * 100}%` }} />
                        </div>
                      </div>
                      <span className={`clock-md text-right text-2xl ${over ? "text-track" : ""}`}>{s.waited}d</span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 text-xs text-muted">Each bar is how long an ask has waited. Past the red mark, it&apos;s time to follow up.</p>
            </figure>
          </div>
        </section>

        <section aria-label="What Connect does" className="mx-auto max-w-6xl px-5 py-16 sm:px-10 lg:py-20">
          <ul className="grid border-t-2 border-ink sm:grid-cols-2">
            {PILLARS.map((p) => (
              <li key={p.title} className="border-b border-line py-6 sm:pr-10 sm:odd:border-r sm:even:pl-10">
                <h2 className="display text-[1.75rem] leading-tight">{p.title}</h2>
                {p.later && <p className="tag mt-2 inline-block">Coming later</p>}
                <p className="mt-2 max-w-md text-muted">{p.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-12 flex flex-wrap items-center gap-5">
            <Link href="/signup" className="btn btn-track btn-lg">
              Get started free
            </Link>
            <span className="text-sm text-muted">Free to start. Your network stays yours.</span>
          </div>
        </section>
      </main>
    </div>
  );
}
