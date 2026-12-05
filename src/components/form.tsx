import type { ComponentProps, ReactNode } from "react";

export const inputClass =
  "w-full rounded-md border border-black/15 bg-transparent px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-white/20";

export const buttonClass =
  "rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60";

export function Field({ label, id, hint, ...props }: ComponentProps<"input"> & { label: string; id: string; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input id={id} name={id} className={inputClass} {...props} />
      {hint}
    </div>
  );
}

export function Alert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const styles =
    tone === "error"
      ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-100"
      : "border border-emerald-600/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-md p-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}
