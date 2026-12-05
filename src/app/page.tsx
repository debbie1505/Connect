import Link from "next/link";

const PILLARS = [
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
  },
  {
    title: "Never start from a blank message",
    body: "AI drafts notes and follow-ups from your shared history, and tells you who to reach out to next.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-20">
      <p className="text-sm font-medium text-indigo-600">Connect</p>
      <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        Your whole professional network, in one place.
      </h1>
      <p className="mt-5 max-w-xl text-lg opacity-75">
        Stop managing relationships across LinkedIn, your inbox, spreadsheets and memory. Connect
        keeps track of who you know, what you discussed, and who to reach out to next.
      </p>
      <div className="mt-8 flex items-center gap-5">
        <Link
          href="/signup"
          className="inline-block rounded-md bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500"
        >
          Get started free
        </Link>
        <Link href="/login" className="font-medium text-indigo-600 hover:underline">
          Sign in
        </Link>
      </div>
      <ul className="mt-16 grid gap-8 sm:grid-cols-2">
        {PILLARS.map((p) => (
          <li key={p.title}>
            <h2 className="font-semibold">{p.title}</h2>
            <p className="mt-1 text-sm opacity-70">{p.body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
