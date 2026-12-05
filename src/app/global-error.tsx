"use client";

import "./globals.css";
import { ErrorView } from "@/components/error-view";

// Replaces the root layout when it fails, so it brings its own <html> and <body>.
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="bg-bg font-sans text-ink antialiased">
        <main id="main" className="px-5">
          <ErrorView {...props} />
        </main>
      </body>
    </html>
  );
}
