import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NavLinks } from "@/components/nav-links";
import { TimezoneSync } from "@/components/timezone-sync";
import { createClient } from "@/lib/supabase/server";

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
          {/* usePathname() can't be known while prerendering a dynamic route, so the links suspend. */}
          <Suspense fallback={<PlainLinks />}>
            <NavLinks />
          </Suspense>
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

function PlainLinks() {
  return (
    <>
      <Link href="/today" className="text-sm opacity-70">
        Today
      </Link>
      <Link href="/contacts" className="text-sm opacity-70">
        Contacts
      </Link>
    </>
  );
}
