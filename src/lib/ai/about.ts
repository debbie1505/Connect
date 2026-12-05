import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";
import { normalizeLinkedInUrl } from "@/lib/linkedin";
import { parseProfileExport, type ProfileFile } from "@/lib/linkedin-profile";
import { getVillage } from "@/lib/village";
import { aiConfigured, writeJson } from "./claude";
import { aiUsesLeft, recordUse } from "./data";
import { ABOUT_SYSTEM, aboutPrompt, clip, type OwnProfile } from "./prompts";

// "About you" from one pasted link: look up the user's own LinkedIn profile through Village, and
// have Claude write their headline and blurb from it. Sends to Claude: the profile's name, headline,
// location, last 5 jobs and 3 schools, plus the user's goals in Conexus. Nothing from their contacts.
//
// Why a link and not their email: Village's lookup by email isn't open to "Sign in with Village"
// apps (it answers 403 insufficient_scope), and it would send the email on to a third party.

export type AutofillResult =
  | { ok: true; headline: string; blurb: string }
  | { ok: false; reason: "unavailable" | "not_found" | "out_of_uses" | "failed"; message: string };

const About = z.object({ headline: z.string(), blurb: z.string() });

/** Fill in "About you" from the user's LinkedIn profile (Settings). Rewrites both fields. */
export async function autofillAbout(rawUrl: string): Promise<AutofillResult> {
  const unavailable = (message: string): AutofillResult => ({ ok: false, reason: "unavailable", message });
  if (!aiConfigured()) return unavailable("AI isn't set up on this server.");
  const url = normalizeLinkedInUrl(rawUrl);
  if (!url) return unavailable("Paste your LinkedIn profile link, like linkedin.com/in/your-name.");

  const [supabase, { today }, village] = await Promise.all([createClient(), userNow(), getVillage()]);
  if (!village) return unavailable("Connect Village first, then try again.");
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return unavailable("Sign in again, then try again.");

  const { data: me } = await supabase
    .from("profiles")
    .select("goals")
    .eq("id", userId)
    .maybeSingle<{ goals: string[] | null }>();
  if (!me) return unavailable("Couldn't load your profile.");
  if ((await aiUsesLeft(supabase, today)) <= 0) return { ok: false, reason: "out_of_uses", message: "You've used today's AI uses. Try again tomorrow." };

  const notFound = async (): Promise<AutofillResult> => {
    await supabase.from("profiles").update({ about_autofill_at: new Date().toISOString(), about_autofill_status: "not_found" }).eq("id", userId);
    return { ok: false, reason: "not_found", message: "Village couldn't find that profile. Check the link, or write a few lines below instead." };
  };
  let profile: OwnProfile;
  try {
    const found = (await village.people.enrich(url, { timeoutMs: 20_000 })) as unknown as OwnProfile;
    profile = { ...found, work_history: found.work_history ?? [], education_history: found.education_history ?? [] };
  } catch (error) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 404) return notFound();
    console.error("[ai] profile lookup failed", status ?? "", error instanceof Error ? error.message : error);
    if (status === 402) return { ok: false, reason: "failed", message: "Your Village account is out of credits for profile lookups." };
    return { ok: false, reason: "failed", message: "Couldn't look up your profile right now. Try again later." };
  }

  return writeAbout(supabase, userId, today, profile, me.goals ?? []);
}

/**
 * Fill in "About you" from LinkedIn's data download (Profile.csv, Positions.csv, Education.csv):
 * the same result as the Village lookup, without Village.
 */
export async function autofillAboutFromExport(files: ProfileFile[]): Promise<AutofillResult> {
  const unavailable = (message: string): AutofillResult => ({ ok: false, reason: "unavailable", message });
  if (!aiConfigured()) return unavailable("AI isn't set up on this server.");
  const parsed = parseProfileExport(files);
  if (!parsed.ok) return unavailable(parsed.error);

  const [supabase, { today }] = await Promise.all([createClient(), userNow()]);
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return unavailable("Sign in again, then try again.");
  const { data: me } = await supabase.from("profiles").select("goals").eq("id", userId).maybeSingle<{ goals: string[] | null }>();
  if ((await aiUsesLeft(supabase, today)) <= 0) return { ok: false, reason: "out_of_uses", message: "You've used today's AI uses. Try again tomorrow." };
  return writeAbout(supabase, userId, today, parsed.profile, me?.goals ?? []);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Claude writes the headline and blurb from the profile; they're saved and the use is counted. */
async function writeAbout(supabase: Supabase, userId: string, today: string, profile: OwnProfile, goals: string[]): Promise<AutofillResult> {
  const me = { goals };
  const result = await writeJson(About, {
    system: ABOUT_SYSTEM,
    prompt: aboutPrompt({ profile, goals: me.goals }),
    effort: "low",
    maxTokens: 2000,
  });
  if (!result.ok) return { ok: false, reason: "failed", message: result.message };

  const headline = clip(result.value.headline, 120);
  const blurb = clip(result.value.blurb, 600);
  const { error } = await supabase
    .from("profiles")
    .update({ headline, blurb, about_autofill_at: new Date().toISOString(), about_autofill_status: "filled" })
    .eq("id", userId);
  if (error) {
    console.error("[ai] couldn't save About you", error.message);
    return { ok: false, reason: "failed", message: "Couldn't save it. Try again." };
  }
  await recordUse(supabase, today);
  return { ok: true, headline, blurb };
}
