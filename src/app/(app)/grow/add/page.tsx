import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { getVillageState } from "@/lib/village";
import { AddTarget } from "../add-target";

export const metadata: Metadata = { title: "Add someone · Grow · Conexus" };

export default function AddPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <Link href="/grow" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Grow
      </Link>
      <PageHeader title="Add someone to meet" description="Someone you'd like to know, and why. They'll show under To reach." />
      <div className="card p-6 sm:p-8">
        <Suspense fallback={<AddTarget village={false} />}>
          <AddTargetWithVillage />
        </Suspense>
      </div>
    </div>
  );
}

async function AddTargetWithVillage() {
  const state = await getVillageState();
  return <AddTarget village={state.kind === "ready" || state.kind === "syncing"} />;
}
