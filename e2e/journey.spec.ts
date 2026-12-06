import { expect, test } from "@playwright/test";
import { readTestUser } from "./test-user";

// The main path, in order, as one new user: sign in → skip setup → add a contact with an ask →
// send it → export the data → delete the account.
test.describe.configure({ mode: "serial" });

test("a new user's first session, start to finish", async ({ page }) => {
  const user = readTestUser();
  test.skip(!user, "Needs SUPABASE_SECRET_KEY (connect-dev) in .env.local to create a test user.");
  if (!user) return;

  await test.step("sign in lands on setup, which can be skipped", async () => {
    await page.goto("/login");
    // Typing before the page is interactive can be wiped when it hydrates.
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/welcome/);
    // Let the page finish loading first: a click before then can be lost.
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Skip setup" }).click();
    await expect(page).toHaveURL(/\/today/);
  });

  await test.step("unknown pages show a helpful 404", async () => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  await test.step("quick add a contact with an ask", async () => {
    await page.goto("/today/add");
    await page.getByLabel("Name").fill("Priya E2E");
    await page.getByLabel("Something to ask them?").selectOption("referral");
    await page.getByLabel(/What exactly/).fill("Referral for Software Engineer Intern");
    await page.getByRole("button", { name: "Add contact" }).click();
    // Wait for the save to finish (its confirmation) before leaving the page.
    await expect(page.locator('form [role="status"]').first()).toBeVisible();
    await page.goto("/today");
    await expect(page.getByText("Priya E2E").first()).toBeVisible();
  });

  await test.step("marking the ask sent counts toward the daily goal", async () => {
    await page.getByRole("button", { name: "I sent it" }).first().click();
    await expect(page.getByText(/1 of \d+ sent today/).first()).toBeVisible();
  });

  await test.step("download your data includes the contact", async () => {
    const res = await page.request.get("/api/export");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.contacts.map((c: { full_name: string }) => c.full_name)).toContain("Priya E2E");
    expect(body.asks).toHaveLength(1);
  });

  await test.step("delete the account", async () => {
    await page.goto("/settings");
    await page.getByText("Delete my account").first().click();
    await page.getByLabel(/Type .delete. to confirm/).fill("delete");
    await page.getByRole("button", { name: "Delete my account for good" }).click();
    await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible();
    await page.goto("/today");
    await expect(page).toHaveURL(/\/login/);
  });
});
