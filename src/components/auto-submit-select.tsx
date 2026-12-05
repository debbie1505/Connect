"use client";

import type { ComponentProps } from "react";

/** A <select> that submits its form as soon as it changes. Without JavaScript the form's own button still works. */
export function AutoSubmitSelect(props: ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
