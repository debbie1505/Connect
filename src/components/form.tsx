import type { ComponentProps, ReactNode } from "react";

export const inputClass = "field";

export const buttonClass = "btn btn-primary btn-lg";

export function Field({ label, id, hint, ...props }: ComponentProps<"input"> & { label: string; id: string; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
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
      ? "border-track bg-track-tint text-track-deep"
      : "border-win bg-win-tint text-win";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xs border p-3 text-sm font-medium ${styles}`}>
      {children}
    </div>
  );
}
