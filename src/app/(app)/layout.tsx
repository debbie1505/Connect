import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { NavLinks } from "@/components/nav-links";
import { TimezoneSync } from "@/components/timezone-sync";
import { createClient } from "@/lib/supabase/server";

// The nav is static and prerendered; everything that needs the user's session streams in below it.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <TimezoneSync />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-card focus:px-3 focus:py-2 focus:outline-ink">
        Skip to content
      </a>
      {/* Track red owns the whole band; faint lane lines run under it. */}
      <header className="lane-band bg-track text-white">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5 sm:px-10">
          <Wordmark className="text-white" />
          {/* usePathname() can't be known while prerendering a dynamic route, so the links suspend. */}
          <div className="flex h-full items-center gap-6">
            <Suspense fallback={<PlainLinks />}>
              <NavLinks />
            </Suspense>
          </div>
          <form action="/auth/signout" method="post" className="ml-auto">
            <button className="text-sm font-medium text-white hover:underline">Sign out</button>
          </form>
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-10 sm:py-10">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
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
      <Link href="/today" className="text-[15px] font-semibold text-white">
        Today
      </Link>
      <Link href="/contacts" className="text-[15px] font-semibold text-white">
        Contacts
      </Link>
    </>
  );
}
