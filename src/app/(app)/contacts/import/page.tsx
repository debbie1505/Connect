import { ArrowLeft, ExternalLink } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { HistoryForm } from "./history-form";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import from LinkedIn · Conexus" };

export default function ImportPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/contacts" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft /> Contacts
        </Link>
        <h1 className="page-title mt-3">Import your LinkedIn connections</h1>
        <p className="mt-1 text-muted">
          Bring your whole network in at once: names, companies, roles and when you connected.
        </p>
      </div>

      <section className="card p-5">
        <h2 className="section-title">1. Get the file from LinkedIn</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            On LinkedIn, open{" "}
            <a
              href="https://www.linkedin.com/mypreferences/d/download-my-data"
              target="_blank"
              rel="noopener noreferrer"
              className="link"
            >
              Settings, then Data privacy, then Get a copy of your data <ExternalLink />
            </a>
            .
          </li>
          <li>
            Choose <strong>“Want something in particular?”</strong>, tick <strong>Connections</strong>,{" "}
            <strong>Messages</strong> and <strong>Invitations</strong>, and click <strong>Request archive</strong>.
          </li>
          <li>LinkedIn emails you a download link, usually within 10 minutes.</li>
          <li>
            Download and unzip it. You need <strong>Connections.csv</strong>, and for step 3,{" "}
            <strong>messages.csv</strong> and <strong>Invitations.csv</strong>.
          </li>
        </ol>
        <p className="mt-3 text-xs text-muted">
          Conexus never asks for your LinkedIn password and never scrapes LinkedIn. You stay in control of what you
          share.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="section-title">2. Upload it here</h2>
        <div className="mt-4">
          <ImportForm />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="section-title">3. Add your LinkedIn history (optional)</h2>
        <p className="mt-1 text-sm text-muted">
          Fill in who you&apos;ve messaged and when, so check-in reminders start from your real last conversation, not
          from today.
        </p>
        <div className="mt-4">
          <HistoryForm />
        </div>
      </section>
    </div>
  );
}
