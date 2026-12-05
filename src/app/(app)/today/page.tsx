import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Today · Connect" };

// Pattern for every page in the app: static parts render instantly (they're in the prerendered shell),
// and anything that reads the user's data sits in its own <Suspense> inside the page. The layout's
// boundary isn't enough: on client navigation only the page re-renders, below that boundary.
export default function TodayPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">
        Hi,{" "}
        <Suspense fallback={<span className="opacity-40">…</span>}>
          <Greeting />
        </Suspense>
      </h1>
      <p className="mt-2 opacity-70">
        Your daily plan will live here: follow-ups due, people to reconnect with, and today&apos;s
        outreach goal. Contacts are coming next.
      </p>
    </section>
  );
}

async function Greeting() {
  const supabase = await createClient();
  // RLS means this select can only ever return the signed-in user's own row.
  const { data: profile } = await supabase.from("profiles").select("full_name").maybeSingle();
  const { data: auth } = await supabase.auth.getClaims();
  return profile?.full_name || (auth?.claims.email as string | undefined) || "there";
}
