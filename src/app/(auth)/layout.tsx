import { Wordmark } from "@/components/brand";

// Sign-in pages: a track-red band carries the brand; the form sits alone on the paper.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="lane-band bg-track text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-5 sm:px-10">
          <Wordmark href="/" className="text-white" />
        </div>
      </header>
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-14">
        {children}
      </main>
    </div>
  );
}
