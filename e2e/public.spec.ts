import { expect, test } from "@playwright/test";

test("home page explains the product and links to sign up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("network");
  await expect(page.getByRole("link", { name: /get started/i }).first()).toHaveAttribute("href", "/signup");
});

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/today");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("the email webhook refuses unsigned requests", async ({ request }) => {
  const res = await request.post("/api/inbound", { data: { type: "email.received", data: {} } });
  expect([401, 404]).toContain(res.status()); // 404 when inbound isn't configured locally
});
