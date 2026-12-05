import { ArrowLeft } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { createContact } from "../actions";
import { ContactForm } from "../contact-form";

export const metadata: Metadata = { title: "Add contact · Connect" };

export default function NewContactPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/contacts" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft /> Contacts
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Add contact</h1>
      </div>
      <ContactForm action={createContact} defaults={{ cadence_days: "60" }} submitLabel="Save contact" cancelHref="/contacts" />
    </div>
  );
}
