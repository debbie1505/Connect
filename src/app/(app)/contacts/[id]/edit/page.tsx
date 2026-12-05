import { ArrowLeft } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { updateContact } from "../../actions";
import { ContactForm } from "../../contact-form";

export const metadata: Metadata = { title: "Edit contact · Connect" };

export default function EditContactPage({ params }: PageProps<"/contacts/[id]/edit">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div aria-hidden className="h-96 animate-pulse rounded-lg bg-subtle" />}>
        <EditContact params={params} />
      </Suspense>
    </div>
  );
}

async function EditContact({ params }: Pick<PageProps<"/contacts/[id]/edit">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: c } = await supabase
    .from("contacts")
    .select("id, full_name, company, role, email, linkedin_url, how_met, notes, tags, cadence_days")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  return (
    <>
      <div>
        <Link href={`/contacts/${c.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft /> {c.full_name}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit contact</h1>
      </div>
      <ContactForm
        // bind() fixes the id on the server: the browser can't swap in a different contact.
        action={updateContact.bind(null, c.id)}
        defaults={{
          full_name: c.full_name,
          company: c.company ?? "",
          role: c.role ?? "",
          email: c.email ?? "",
          linkedin_url: c.linkedin_url ?? "",
          how_met: c.how_met ?? "",
          notes: c.notes ?? "",
          tags: (c.tags ?? []).join(", "),
          cadence_days: c.cadence_days ? String(c.cadence_days) : "",
        }}
        submitLabel="Save changes"
        cancelHref={`/contacts/${c.id}`}
      />
    </>
  );
}
