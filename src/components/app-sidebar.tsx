import { LogOut, Settings } from "lucide-react";
import { Suspense } from "react";
import { Wordmark } from "./brand";
import { NAV, navItemClass, navLinkClass } from "./nav-config";
import { NavLinks, SettingsLink, Shortcuts } from "./nav-links";

/** The app's navigation: a left sidebar on desktop, a top bar on phones. */
export function AppSidebar() {
  return (
  <aside className="border-b border-line bg-bg lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
    <nav aria-label="Main" className="flex items-center gap-1 px-5 py-3 sm:px-10 lg:flex-1 lg:flex-col lg:items-stretch lg:px-4 lg:py-6">
      {/* Phone and tablet: the mark's left edge lines up with the page content (px-5, sm:px-10).
              Desktop: a row as tall as a nav link; the name lines up with the link labels and the
              mark sits centred on the icon column. */}
          <Wordmark compact className="mr-2 shrink-0 lg:mb-6 lg:mr-0 lg:h-10 lg:px-2.5" />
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
  );
}

function PlainLinks() {
  return NAV.map(({ href, label, icon: Icon }) => (
    <a key={href} href={href} className={`${navLinkClass} text-muted`}>
      <Icon aria-hidden className="size-[1.125rem]" />
      {label}
    </a>
  ));
}

