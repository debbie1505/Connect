"use client";

import { useId, useState } from "react";
import { checkPassword, PASSWORD_RULES, type PasswordContext } from "@/lib/password";
import { inputClass } from "./form";

type Props = {
  id: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  /** Show the live rules checklist (sign-up and reset only). */
  withRules?: boolean;
  ctx?: PasswordContext;
  onValueChange?: (value: string) => void;
};

export function PasswordField({ id, label, autoComplete, withRules, ctx = {}, onValueChange }: Props) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const rulesId = useId();

  const failedIds = new Set(checkPassword(value, ctx).failed.map((r) => r.id));
  const rules = PASSWORD_RULES.filter((r) => !r.quiet || (value && failedIds.has(r.id)));
  const passed = rules.filter((r) => !failedIds.has(r.id)).length;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          autoComplete={autoComplete}
          // Paste stays allowed: blocking it breaks password managers, which make strong passwords easy.
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onValueChange?.(e.target.value);
          }}
          aria-describedby={withRules ? rulesId : undefined}
          className={`${inputClass} pr-16`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 px-3 text-sm text-muted hover:opacity-100"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      {withRules && (
        <div id={rulesId}>
          <p className="sr-only" aria-live="polite">
            {value ? `${passed} of ${rules.length} password requirements met` : ""}
          </p>
          <ul className="mt-1 grid gap-1 text-sm">
            {rules.map((rule) => {
              const ok = value.length > 0 && !failedIds.has(rule.id);
              return (
                <li key={rule.id} className={ok ? "text-success-ink" : "text-muted"}>
                  <svg aria-hidden width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2 inline-block align-[-2px]">
                    {ok ? <path d="M3 8.5l3.2 3L13 4.5" /> : <circle cx="8" cy="8" r="5" />}
                  </svg>
                  {rule.label}
                  <span className="sr-only">{ok ? " (met)" : " (not met)"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
