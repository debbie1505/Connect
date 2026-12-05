import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { NAV, navItemClass, navLinkClass } from "@/components/nav-config";
import { NavLinks } from "@/components/nav-links";
import { TimezoneSync } from "@/components/timezone-sync";
import { createClient } from "@/lib/supabase/server";

// The shell is static and prerendered; everything that needs the user's session streams in below it.
// Desktop: a left sidebar. Phone: a top bar with the same links.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <TimezoneSync />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:shadow-[var(--shadow-card)]">
        Skip to content
      </a>
      <aside className="border-b border-line bg-bg lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <nav aria-label="Main" className="flex items-center gap-1 px-4 py-2.5 lg:flex-1 lg:flex-col lg:items-stretch lg:px-3 lg:py-4">
          <Wordmark compact className="mr-2 px-1 lg:mb-5 lg:mr-0" />
          {/* usePathname() can't be known while prerendering a dynamic route, so the links suspend. */}
          <div className="flex gap-1 lg:flex-col">
            <Suspense fallback={<PlainLinks />}>
              <NavLinks />
            </Suspense>
          </div>
          <form action="/auth/signout" method="post" className="ml-auto lg:ml-0 lg:mt-auto">
            <button className={`${navItemClass} w-full text-muted hover:bg-subtle hover:text-ink`}>
              <LogOut aria-hidden className="size-4" />
              <span className="sr-only sm:not-sr-only">Sign out</span>
            </button>
          </form>
        </nav>
      </aside>
      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Suspense fallback={<p className="text-muted">Loading…</p>}>
            <RequireUser>{children}</RequireUser>
          </Suspense>
        </div>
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
  return NAV.map(({ href, label, icon: Icon }) => (
    <a key={href} href={href} className={`${navLinkClass} text-muted`}>
      <Icon aria-hidden className="size-4" />
      {label}
    </a>
  ));
}
