import type { Metadata } from "next";
import Link from "next/link";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import from LinkedIn · Connect" };

export default function ImportPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/contacts" className="text-sm text-indigo-600 hover:underline">
          ← Contacts
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Import your LinkedIn connections</h1>
        <p className="mt-1 opacity-70">
          Bring your whole network in at once: names, companies, roles and when you connected.
        </p>
      </div>

      <section className="rounded-xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="font-semibold">1. Get the file from LinkedIn</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            On LinkedIn, open{" "}
            <a
              href="https://www.linkedin.com/mypreferences/d/download-my-data"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline"
            >
              Settings → Data privacy → Get a copy of your data ↗
            </a>
            .
          </li>
          <li>
            Choose <strong>“Want something in particular?”</strong>, tick <strong>Connections</strong>, and click{" "}
            <strong>Request archive</strong>.
          </li>
          <li>LinkedIn emails you a download link, usually within 10 minutes.</li>
          <li>
            Download and unzip it. The file you need is <strong>Connections.csv</strong>.
          </li>
        </ol>
        <p className="mt-3 text-xs opacity-60">
          Connect never asks for your LinkedIn password and never scrapes LinkedIn. You stay in control of what you
          share.
        </p>
      </section>

      <section className="rounded-xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="font-semibold">2. Upload it here</h2>
        <div className="mt-4">
          <ImportForm />
        </div>
      </section>
    </div>
  );
}
