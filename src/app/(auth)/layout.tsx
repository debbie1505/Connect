import { Wordmark } from "@/components/brand";

// Sign-in pages: a centred card on the quiet page ground.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col items-center px-4 py-10 sm:py-16">
      <Wordmark href="/" />
      <main id="main" className="card mt-8 flex w-full max-w-[26rem] flex-col gap-6 p-6 sm:p-8">
        {children}
      </main>
    </div>
  );
}
