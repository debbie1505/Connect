import "server-only";
import type { GmailMessage } from "./parse";

// Google OAuth and the Gmail API, over plain fetch. Scope gmail.metadata: headers and labels only,
// never message bodies or attachments.

/** Cookie holding the one-time OAuth state between /auth/google/start and the callback. */
export const STATE_COOKIE = "g_oauth";

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.metadata";
const SCOPES = ["openid", "email", GMAIL_SCOPE].join(" ");
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

export function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SUPABASE_SECRET_KEY);
}

export function authUrl(state: string, redirectUri: string): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    // Let the user pick which Google account (any address, not just the one they signed in with),
    // and always show consent, so Google always returns a refresh token.
    prompt: "select_account consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  return u.toString();
}

async function token(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...body }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, string | undefined>;
  return { ok: res.ok, json };
}

export async function exchangeCode(code: string, redirectUri: string) {
  const { ok, json } = await token({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (!ok || !json.access_token) return null;
  return { accessToken: json.access_token, refreshToken: json.refresh_token ?? null, scope: json.scope ?? "" };
}

export class GoogleAuthError extends Error {}

/** A short-lived access token. Throws GoogleAuthError when the user revoked access or the token expired. */
export async function accessToken(refreshToken: string): Promise<string> {
  const { ok, json } = await token({ refresh_token: refreshToken, grant_type: "refresh_token" });
  if (ok && json.access_token) return json.access_token;
  if (json.error === "invalid_grant") throw new GoogleAuthError("Gmail access was removed or expired. Connect Gmail again.");
  // invalid_client: the client ID or secret on this server is wrong (e.g. the secret was reset).
  throw new GoogleAuthError(`Google refused the sign-in (${json.error ?? "unknown"}${json.error_description ? `: ${json.error_description}` : ""}).`);
}

export async function revoke(refreshToken: string): Promise<void> {
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: refreshToken }),
  }).catch(() => undefined);
}

export class HistoryExpired extends Error {}
/** Google asked us to slow down and kept refusing after retries. Transient: the next sync resumes. */
export class RateLimited extends Error {}

const RATE_REASONS = new Set(["rateLimitExceeded", "userRateLimitExceeded", "quotaExceeded"]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function gmailClient(access: string) {
  async function get<T>(path: string, params: Record<string, string | string[] | undefined> = {}): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) for (const x of [v].flat()) if (x) qs.append(k, x);
    let res = await fetch(`${GMAIL}${path}?${qs}`, { headers: { authorization: `Bearer ${access}` }, cache: "no-store" });
    // Too fast: back off (1, 2, 4, 8 s, or what Google says) and try again.
    for (let attempt = 0; attempt < 4 && (res.status === 429 || res.status === 403); attempt++) {
      const body = (await res.clone().json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
      if (res.status === 403 && !RATE_REASONS.has(body?.error?.errors?.[0]?.reason ?? "")) break;
      const after = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(after) && after > 0 ? Math.min(after, 30) * 1000 : 1000 * 2 ** attempt);
      res = await fetch(`${GMAIL}${path}?${qs}`, { headers: { authorization: `Bearer ${access}` }, cache: "no-store" });
    }
    if (res.status === 404 && path === "/history") throw new HistoryExpired();
    if (!res.ok) {
      // Google's own reason, e.g. insufficientPermissions or accessNotConfigured. Never contains tokens.
      const body = (await res.json().catch(() => null)) as { error?: { message?: string; errors?: { reason?: string }[] } } | null;
      const reason = body?.error?.errors?.[0]?.reason ?? "unknown";
      const detail = `${path.split("/")[1]} ${res.status} ${reason}: ${body?.error?.message ?? ""}`.slice(0, 300);
      console.error("[gmail]", detail);
      if (res.status === 429 || RATE_REASONS.has(reason)) throw new RateLimited(detail);
      if (res.status === 401) throw new GoogleAuthError("Gmail access was removed. Connect Gmail again.");
      if (res.status === 403) throw new GoogleAuthError(`Gmail refused (${detail}).`);
      throw new Error(`gmail ${detail}`);
    }
    return res.json() as Promise<T>;
  }
  return {
    profile: () => get<{ emailAddress: string; historyId: string }>("/profile"),
    /** Newest first. labelIds: only messages with all of these labels. */
    list: (labelIds: string[], pageToken?: string) =>
      get<{ messages?: { id: string }[]; nextPageToken?: string }>("/messages", { maxResults: "100", labelIds, pageToken }),
    history: (startHistoryId: string, pageToken?: string) =>
      get<{ history?: { messagesAdded?: { message: { id: string } }[] }[]; historyId?: string; nextPageToken?: string }>("/history", {
        startHistoryId,
        historyTypes: "messageAdded",
        maxResults: "500",
        pageToken,
      }),
    message: (id: string) =>
      get<GmailMessage>(`/messages/${encodeURIComponent(id)}`, { format: "metadata", metadataHeaders: ["From", "To", "Cc", "Subject", "Message-ID"] }),
  };
}
