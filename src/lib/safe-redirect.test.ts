import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
  it("keeps same-site paths", () => {
    expect(safeRedirectPath("/contacts?x=1")).toBe("/contacts?x=1");
  });

  it("falls back when missing", () => {
    expect(safeRedirectPath(null)).toBe("/today");
    expect(safeRedirectPath("")).toBe("/today");
  });

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "evil.com",
    "javascript:alert(1)",
    "/\t/evil.com",
  ])("rejects %s", (bad) => {
    expect(safeRedirectPath(bad)).toBe("/today");
  });
});
