import { createClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

// A throwaway, already-confirmed user for one test run, made with the dev project's secret key.
export const USER_FILE = "e2e/.auth/user.json";
const PROD_REF = "gjqinjagmfuppufydbdd";

export type TestUser = { id: string; email: string; password: string };

/** Null without a secret key: the signed-in journey is then skipped. */
export function admin() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  if (url.includes(PROD_REF)) throw new Error("e2e refuses to run against the production database");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function createTestUser(): Promise<TestUser | null> {
  const client = admin();
  if (!client) {
    console.warn("e2e: no SUPABASE_SECRET_KEY in .env.local, so the signed-in journey is skipped.");
    return null;
  }
  const stamp = Date.now().toString(36);
  const email = `e2e-${stamp}@example.com`;
  const password = `E2e-${crypto.randomUUID()}`;
  const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "E2E Tester" } });
  if (error || !data.user) throw new Error(`couldn't create the test user: ${error?.message}`);
  const user = { id: data.user.id, email, password };
  mkdirSync("e2e/.auth", { recursive: true });
  writeFileSync(USER_FILE, JSON.stringify(user));
  return user;
}

export function readTestUser(): TestUser | null {
  return existsSync(USER_FILE) ? (JSON.parse(readFileSync(USER_FILE, "utf8")) as TestUser) : null;
}

/** Remove the test user if a test didn't already delete the account. */
export async function removeTestUser() {
  if (!existsSync(USER_FILE)) return;
  const user = readTestUser();
  if (user) await admin()?.auth.admin.deleteUser(user.id).catch(() => undefined);
  rmSync(USER_FILE, { force: true });
}
