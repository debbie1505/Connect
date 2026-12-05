import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { QuickAdd } from "../quick-add";

export const metadata: Metadata = { title: "Quick add · Conexus" };

export default function QuickAddPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <Link href="/today" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft /> Today
      </Link>
      <PageHeader title="Quick add" description="Met someone? Save them now, and what you'd like to ask them." />
      <div className="card p-6 sm:p-8">
        <QuickAdd />
      </div>
    </div>
  );
}
