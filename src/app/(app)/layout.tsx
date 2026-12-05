import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TimezoneSync } from "@/components/timezone-sync";
import { createClient } from "@/lib/supabase/server";

const NAV = [
  { href: "/today", label: "Today" },
  // M1+: { href: "/contacts", label: "Contacts" }, { href: "/pipeline", label: "Pipeline" }, { href: "/grow", label: "Grow" },
];

// The nav is static and prerendered; everything that needs the user's session streams in below it.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <TimezoneSync />
      <header className="border-b border-black/10 dark:border-white/10">
        <nav aria-label="Main" className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <Link href="/today" className="font-semibold">
            Connect
          </Link>
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm opacity-80 hover:opacity-100">
              {item.label}
            </Link>
          ))}
          <form action="/auth/signout" method="post" className="ml-auto">
            <button className="text-sm opacity-70 hover:opacity-100">Sign out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        <Suspense fallback={<p className="opacity-60">Loading…</p>}>
          <RequireUser>{children}</RequireUser>
        </Suspense>
      </main>
    </div>
  );
}

async function RequireUser({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // The proxy already redirects, but check again here: pages must never rely on the proxy alone.
  if (!data?.claims) redirect("/login");
  return children;
}
