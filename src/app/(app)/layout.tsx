import { LogOut, Settings } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { NAV, navItemClass, navLinkClass } from "@/components/nav-config";
import { NavLinks, SettingsLink, Shortcuts } from "@/components/nav-links";
import { FeedbackProvider } from "@/components/feedback";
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
      <aside className="border-b border-line bg-bg lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <nav aria-label="Main" className="flex items-center gap-1 px-3 py-3 sm:px-4 lg:flex-1 lg:flex-col lg:items-stretch lg:px-4 lg:py-6">
          <Wordmark compact className="mr-1 shrink-0 px-1 lg:mb-8 lg:mr-0 lg:px-2" />
          {/* usePathname() can't be known while prerendering a dynamic route, so the links suspend. */}
          <div className="flex min-w-0 gap-0.5 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
            <Suspense fallback={<PlainLinks />}>
              <NavLinks />
            </Suspense>
          </div>
          <div className="ml-auto flex shrink-0 lg:ml-0 lg:mt-auto lg:flex-col lg:gap-1">
            <Suspense
              fallback={
                <a href="/settings" className={`${navItemClass} text-muted hover:bg-subtle hover:text-ink max-lg:px-2.5`}>
                  <Settings aria-hidden className="size-[1.125rem]" />
                  <span className="max-lg:sr-only">Settings</span>
                </a>
              }
            >
              <SettingsLink />
              <Shortcuts />
            </Suspense>
            <form action="/auth/signout" method="post" className="max-lg:hidden">
              <button className={`${navItemClass} w-full text-muted hover:bg-subtle hover:text-ink`}>
                <LogOut aria-hidden className="size-[1.125rem]" />
                Sign out
              </button>
            </form>
          </div>
        </nav>
      </aside>
      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-10 sm:py-12 lg:py-16">
          <Suspense fallback={<p className="text-muted">Loading…</p>}>
            <RequireUser>
              <FeedbackProvider>{children}</FeedbackProvider>
            </RequireUser>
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
      <Icon aria-hidden className="size-[1.125rem]" />
      {label}
    </a>
  ));
}
