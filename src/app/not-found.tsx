import Link from "next/link";
import { Wordmark } from "@/components/brand";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <Wordmark href="/" />
      <h1 className="page-title mt-10 text-3xl">Page not found</h1>
      <p className="mt-3 text-muted">The link may be old, or the page may have moved.</p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/today" className="btn btn-primary">
          Go to Today
        </Link>
        <Link href="/" className="btn">
          Home page
        </Link>
      </div>
    </main>
  );
}
