import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createVillageAdmin } from "@villagehq/sdk/server";
import * as oauth from "openid-client";
import { cache } from "react";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Village (village.ai) maps who each user knows across email, calendar and LinkedIn. Each Conexus
// user links their own Village account ("Sign in with Village", OpenID Connect); we keep only their
// Village id (`sub`). Server calls then send our secret key plus that sub, and each user's calls
// spend their own Village credits. Guide: node_modules/@villagehq/sdk/docs/sign-in-from-your-server.md

const SECRET_KEY = process.env.VILLAGE_SECRET_KEY;
const CLIENT_ID = process.env.VILLAGE_CLIENT_ID;
const CLIENT_SECRET = process.env.VILLAGE_CLIENT_SECRET;

/** False until the Village keys are in the environment; every Village feature hides itself then. */
export const villageEnabled = Boolean(SECRET_KEY && CLIENT_ID && CLIENT_SECRET);

export const VILLAGE_REDIRECT_URI = `${env.siteUrl}/auth/village/callback`;
export const VILLAGE_SCOPE = "openid profile email network groups offline_access";

let oauthConfig: Promise<oauth.Configuration> | undefined;

/** Village's OpenID configuration, discovered once per server instance. */
export function villageOAuth() {
  oauthConfig ??= oauth
    .discovery(
      new URL("https://api.village.ai/oauth2"),
      CLIENT_ID ?? "",
      undefined,
      // Village refuses client_secret_post, openid-client's default.
      oauth.ClientSecretBasic(CLIENT_SECRET ?? ""),
    )
    .catch((error: unknown) => {
      oauthConfig = undefined;
      throw error;
    });
  return oauthConfig;
}

let admin: ReturnType<typeof createVillageAdmin> | undefined;
function villageAdmin() {
  admin ??= createVillageAdmin({ secretKey: SECRET_KEY ?? "" });
  return admin;
}

// ─── The stored link ──────────────────────────────────────────────────────────
// RLS lets a user write their own village_links row, so a forged sub must not work. The server
// signs (user_id, sub) with a key derived from the Village secret key, and ignores rows whose
// signature doesn't match. Rolling the Village secret key makes everyone link again.

function linkSignature(userId: string, sub: string) {
  const key = createHmac("sha256", SECRET_KEY ?? "").update("connect:village-link:v1").digest();
  return createHmac("sha256", key).update(`${userId}\n${sub}`).digest("hex");
}

function validSignature(userId: string, sub: string, sig: string) {
  const expected = Buffer.from(linkSignature(userId, sub), "hex");
  const given = Buffer.from(sig, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Save the signed-in user's Village id. `sub` must come from an ID token we verified. */
export async function saveVillageLink(userId: string, sub: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("village_links")
    .upsert({ user_id: userId, sub, sig: linkSignature(userId, sub), linked_at: new Date().toISOString() });
  if (error) throw new Error(`Couldn't save the Village link: ${error.message}`);
}

export async function deleteVillageLink() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (auth?.claims.sub) await supabase.from("village_links").delete().eq("user_id", auth.claims.sub);
}

export type VillageClient = ReturnType<ReturnType<typeof createVillageAdmin>["forUser"]>;

/**
 * The signed-in user's Village client, or null when Village isn't set up or they haven't linked it.
 * cache(): one lookup per request, however many components ask.
 */
export const getVillage = cache(async (): Promise<VillageClient | null> => {
  if (!villageEnabled) return null;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;
  const { data: link } = await supabase.from("village_links").select("sub, sig").eq("user_id", userId).maybeSingle();
  if (!link || !validSignature(userId, link.sub, link.sig)) return null;
  return villageAdmin().forUser(link.sub);
});

export type VillageState =
  | { kind: "off" } // Village keys not configured on this server
  | { kind: "unlinked" }
  | { kind: "setup" } // linked, but they haven't added a network source in Village yet
  | { kind: "syncing" }
  | { kind: "ready"; email: string | null; needsAttention: boolean }
  | { kind: "revoked" } // they removed Conexus in Village, or the grant lapsed
  | { kind: "error" };

/** Where the user's Village connection stands. `user.get()` is free. */
export const getVillageState = cache(async (): Promise<VillageState> => {
  if (!villageEnabled) return { kind: "off" };
  const village = await getVillage();
  if (!village) return { kind: "unlinked" };
  try {
    const user = await village.user.get({ timeoutMs: 8000 });
    if (user.status === "ready" || user.status === "needs_attention") {
      return { kind: "ready", email: user.email ?? null, needsAttention: user.status === "needs_attention" };
    }
    if (user.status === "syncing") return { kind: "syncing" };
    return { kind: "setup" };
  } catch (error) {
    return villageErrorState(error);
  }
});

/** Maps a thrown Village error to a state the UI can explain; anything unknown is "error". */
export function villageErrorState(error: unknown): VillageState {
  const code = (error as { code?: string } | null)?.code;
  if (code === "grant_required" || code === "insufficient_scope" || code === "app_access_revoked") return { kind: "revoked" };
  if (code === "not_connected") return { kind: "setup" };
  if (code === "not_synced") return { kind: "syncing" };
  return { kind: "error" };
}

/** A fresh Village page where the user adds a network source. Works for 10 minutes. */
export async function villageSetupUrl(): Promise<string | null> {
  const village = await getVillage();
  if (!village) return null;
  const { data } = await village.api.POST("/v2/user/setup-link", { body: { step: "checklist" } });
  return (data as { data?: { url?: string } } | undefined)?.data?.url ?? null;
}
