import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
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
      <AppSidebar />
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
  // First visit: set up first (src/app/welcome). If the column isn't there yet (migration not
  // pushed), the query errors and we let them through rather than lock anyone out.
  const { data: profile, error } = await supabase.from("profiles").select("onboarded_at").eq("id", data.claims.sub).maybeSingle();
  if (!error && profile && !profile.onboarded_at) redirect("/welcome");
  return children;
}
