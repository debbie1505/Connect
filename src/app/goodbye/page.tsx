import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand";

export const metadata: Metadata = { title: "Account deleted · Conexus" };

export default function Goodbye() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <Wordmark href="/" />
      <h1 className="page-title mt-10 text-3xl">Your account is deleted</h1>
      <p className="mt-3 text-muted">
        Your contacts, asks, history and settings are gone from Conexus. Thanks for trying it.
      </p>
      <div className="mt-8">
        <Link href="/" className="btn">
          Back to the home page
        </Link>
      </div>
    </main>
  );
}
