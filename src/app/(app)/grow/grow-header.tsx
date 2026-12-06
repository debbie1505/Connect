import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader, Tabs, type TabItem } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { followupsDue } from "./followups";

export type GrowView = "queue" | "sent" | "connected" | "companies" | "progress" | "find";

const VIEWS: { view: GrowView; href: string; label: string; status?: "queued" | "requested" }[] = [
  { view: "queue", href: "/grow", label: "To reach", status: "queued" },
  { view: "sent", href: "/grow/sent", label: "Request sent", status: "requested" },
  { view: "connected", href: "/grow/connected", label: "Connected" },
  { view: "companies", href: "/grow/companies", label: "Companies" },
  { view: "progress", href: "/grow/progress", label: "Progress" },
];

/** Title, "Add someone", and the Grow tabs. Counts stream in; the tabs work without them. */
export function GrowHeader({ current }: { current: GrowView }) {
  const plain = VIEWS.map((v) => ({ href: v.href, label: v.label, current: v.view === current }));
  return (
    <div className="space-y-8">
      <PageHeader
        title="Grow your network"
        description="People you want to meet but aren't connected with yet, and who you know who could introduce you. Once you connect, they move to Contacts."
        actions={
          <>
            <Link href="/grow/find" aria-current={current === "find" ? "page" : undefined} className="btn btn-lg">
              <Search aria-hidden className="size-4" />
              Who do I know at…
            </Link>
            <Link href="/grow/add" className="btn btn-primary btn-lg">
              <Plus aria-hidden className="size-4" />
              Add someone
            </Link>
          </>
        }
      />
      <Suspense fallback={<Tabs label="Grow" items={plain} />}>
        <CountedTabs current={current} />
      </Suspense>
    </div>
  );
}

async function CountedTabs({ current }: { current: GrowView }) {
  const supabase = await createClient();
  const counts = await Promise.all(
    VIEWS.map(async (v) => {
      // Connected: new connections still waiting for a thank-you.
      if (v.view === "connected") return (await followupsDue()) || null;
      if (!v.status) return null;
      const { count } = await supabase.from("targets").select("id", { count: "exact", head: true }).eq("status", v.status);
      return count;
    }),
  );
  const items: TabItem[] = VIEWS.map((v, i) => ({ href: v.href, label: v.label, count: counts[i], current: v.view === current }));
  return <Tabs label="Grow" items={items} />;
}
