import { ArrowRight, BellRing, CalendarCheck, MessagesSquare, Sparkles, Upload, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/brand";

const FEATURES: { icon: LucideIcon; title: string; body: string; later?: boolean }[] = [
  {
    icon: Users,
    title: "Every person, every touchpoint",
    body: "One profile per contact with the full history: messages, coffee chats, events, and what you talked about.",
  },
  {
    icon: BellRing,
    title: "Asks that don't go stale",
    body: "Track referral and intro requests from the first message to a yes, with follow-ups scheduled for you.",
  },
  {
    icon: Upload,
    title: "Bring your LinkedIn network",
    body: "Import your connections from LinkedIn's data export in one step. Nothing is scraped.",
  },
  {
    icon: CalendarCheck,
    title: "A daily plan, not a database",
    body: "Today shows who to follow up with, who to reconnect with, and how your outreach is going.",
  },
  {
    icon: MessagesSquare,
    title: "A network that keeps growing",
    body: "Keep a queue of people you want to meet, and see who you already know at their company to ask for a warm intro.",
  },
  {
    icon: Sparkles,
    title: "Never start from a blank message",
    body: "AI drafts notes and follow-ups from your shared history, and tells you who to reach out to next.",
    later: true,
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-card">
      <header className="sticky top-0 z-10 border-b border-line bg-card/85 backdrop-blur">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-8">
          <Wordmark href="/" />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost">
              Sign in
            </Link>
            <Link href="/signup" className="btn btn-primary">
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main id="main" className="flex-1">
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 text-center sm:px-8 sm:pt-24">
          <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Your whole professional network, in one place.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted text-pretty">
            Stop managing relationships across LinkedIn, your inbox, spreadsheets and memory. Connect keeps track of who
            you know, what you discussed, and who to reach out to next.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className="btn btn-primary btn-lg">
              Get started free <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link href="/login" className="btn btn-lg">
              Sign in
            </Link>
          </div>

          <ProductPreview />
        </section>

        <section aria-labelledby="features" className="border-t border-line bg-bg">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
            <h2 id="features" className="max-w-xl text-3xl font-semibold tracking-tight text-balance">
              Everything you need to keep relationships moving
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              Built for job seekers first, and for anyone who wants to stay close to the people they meet.
            </p>
            <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body, later }) => (
                <li key={title}>
                  <span className="grid size-9 place-items-center rounded-lg bg-accent-soft text-accent">
                    <Icon aria-hidden className="size-[18px]" />
                  </span>
                  <h3 className="mt-4 flex flex-wrap items-center gap-2 font-semibold">
                    {title}
                    {later && <span className="badge bg-subtle text-muted ring-1 ring-inset ring-line">Coming later</span>}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-16 sm:flex-row sm:items-center sm:px-8">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Start organizing your network today</h2>
              <p className="mt-2 text-muted">Free to start. Your contacts stay private to you.</p>
            </div>
            <Link href="/signup" className="btn btn-primary btn-lg">
              Create your account
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-5 py-6 text-sm text-muted sm:px-8">
          <LogoMark className="size-5" />
          Connect
        </div>
      </footer>
    </div>
  );
}

// A static illustration of the Today screen, with example people.
const SAMPLE = [
  { name: "Maya Chen", company: "Stripe", ask: "Referral for Software Engineer Intern", badge: "Overdue by 2 days", tone: "bg-danger-soft text-danger-ink ring-danger/20" },
  { name: "Jordan Ruiz", company: "Figma", ask: "Intro to the design systems lead", badge: "Due today", tone: "bg-warn-soft text-warn-ink ring-warn/30" },
  { name: "Priya Natarajan", company: "Vanguard", ask: "Advice on the new-grad search", badge: "Due today", tone: "bg-accent-soft text-accent-ink ring-accent/20" },
];

function ProductPreview() {
  return (
    <figure className="mx-auto mt-16 max-w-4xl text-left" aria-label="Example of the Today screen">
      <div className="rounded-2xl border border-line bg-bg p-2 shadow-[0_24px_48px_-16px_rgb(24_24_27/0.18)]">
        <div className="overflow-hidden rounded-xl border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <p className="font-semibold">Due today</p>
              <p className="text-xs text-muted">Asks to send and follow-ups that are due.</p>
            </div>
            <span className="hidden text-sm text-muted sm:block">
              <span className="font-semibold text-ink">3</span> of 5 sent today
            </span>
          </div>
          <ul className="divide-y divide-line">
            {SAMPLE.map((s) => (
              <li key={s.name} className="flex flex-wrap items-center gap-3 px-5 py-3.5 sm:flex-nowrap">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">
                  {s.name.split(" ").map((w) => w[0]).join("")}
                </span>
                <div className="min-w-0 flex-1 basis-52">
                  <p className="text-sm font-medium sm:truncate">
                    {s.name} <span className="font-normal text-muted">· {s.company}</span>
                  </p>
                  <p className="text-sm text-muted sm:truncate">{s.ask}</p>
                </div>
                <span className={`badge ml-11 ring-1 ring-inset sm:ml-0 ${s.tone}`}>{s.badge}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">Example data</figcaption>
    </figure>
  );
}
