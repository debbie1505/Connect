"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ASK_KIND_LABEL } from "@/lib/asks";
import { addDays } from "@/lib/dates";
import { DAILY_GOAL_OPTIONS, FIRST_PEOPLE_MAX, firstTouchOffsets, GOAL_VALUES, nextStepHref } from "@/lib/onboarding";
import { quickAddSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { userNow } from "@/lib/user-day";

/** done: setup is finished; the page then loads Today (see ActionForm). */
export type StepState = { error: string } | { done: true } | null;

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) redirect("/login?next=/welcome");
  return { supabase, userId };
}

// ─── Step 1: about you ────────────────────────────────────────────────────────

const basicsSchema = z.object({
  full_name: z.string().trim().min(1, "Enter your name.").max(200, "That name is too long."),
  goals: z.array(z.enum(GOAL_VALUES)).max(GOAL_VALUES.length),
  daily_goal: z.coerce.number().int().min(1).max(100),
});

export async function saveBasics(_prev: StepState, formData: FormData): Promise<StepState> {
  const parsed = basicsSchema.safeParse({
    full_name: formData.get("full_name") ?? "",
    goals: formData.getAll("goals"),
    daily_goal: formData.get("daily_goal") ?? DAILY_GOAL_OPTIONS[1],
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { supabase, userId } = await signedIn();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", userId);
  if (error) return { error: "Couldn't save that. Try again." };
  redirect(nextStepHref("you")!);
}

// ─── Step 2: your profile ─────────────────────────────────────────────────────

const profileSchema = z.object({
  headline: z.string().trim().max(120, "Keep the headline under 120 characters."),
  blurb: z.string().trim().max(600, "Keep it under 600 characters."),
});

export async function saveProfileStep(_prev: StepState, formData: FormData): Promise<StepState> {
  const parsed = profileSchema.safeParse({ headline: formData.get("headline") ?? "", blurb: formData.get("blurb") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { supabase, userId } = await signedIn();
  const { error } = await supabase
    .from("profiles")
    .update({ headline: parsed.data.headline || null, blurb: parsed.data.blurb || null })
    .eq("id", userId);
  if (error) return { error: "Couldn't save that. Try again." };
  redirect(nextStepHref("profile")!);
}

// ─── Step 4: first people ─────────────────────────────────────────────────────

const peopleSchema = z.object({
  ids: z.array(z.uuid()).min(1, "Choose at least one person, or skip this step.").max(FIRST_PEOPLE_MAX),
  cadence_days: z.enum(["30", "60", "90"]).transform(Number),
});

/** Keep in touch with the chosen people, and put the first couple on Today right away. */
export async function chooseFirstPeople(_prev: StepState, formData: FormData): Promise<StepState> {
  const parsed = peopleSchema.safeParse({ ids: formData.getAll("ids"), cadence_days: formData.get("cadence_days") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { supabase, userId } = await signedIn();
  const { today } = await userNow();
  const { ids, cadence_days } = parsed.data;

  // Setting the cadence schedules the first check-in a full cadence away (a database trigger).
  // Then move each first check-in up, two people a day, so Today has someone in it from day one.
  const { error } = await supabase
    .from("contacts")
    .update({ cadence_days, sort_status: "keep", sorted_at: new Date().toISOString() })
    .in("id", ids)
    .eq("user_id", userId);
  if (error) return { error: "Couldn't save that. Try again." };
  const offsets = firstTouchOffsets(ids.length);
  const results = await Promise.all(
    ids.map((id, i) => supabase.from("contacts").update({ next_touch_on: addDays(today, offsets[i]!) }).eq("id", id).eq("user_id", userId)),
  );
  if (results.some((r) => r.error)) return { error: "Saved some of them. Try again for the rest." };
  return finish(supabase, userId);
}

/** No contacts yet: add one person, and optionally what to ask them for, due today. */
export async function addFirstPerson(_prev: StepState, formData: FormData): Promise<StepState> {
  const parsed = quickAddSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const { ask_kind, ask_detail, ask_deadline, ...contact } = parsed.data;
  const { supabase, userId } = await signedIn();
  const { today } = await userNow();

  const { data: created, error } = await supabase
    .from("contacts")
    .insert({ ...contact, cadence_days: contact.cadence_days ?? 60 })
    .select("id")
    .single();
  if (error || !created) return { error: "Couldn't save that person. Try again." };

  if (ask_kind) {
    const label = ASK_KIND_LABEL[ask_kind];
    const title = ask_detail ?? (contact.company ? `${label} at ${contact.company}` : `${label} from ${contact.full_name}`);
    const { error: askError } = await supabase.from("asks").insert({ contact_id: created.id, kind: ask_kind, title, next_action_on: today, deadline: ask_deadline });
    if (askError) return { error: "Saved the person, but not the ask. Add it from their page." };
  } else {
    // No ask: they show up on Today to check in with instead.
    await supabase.from("contacts").update({ next_touch_on: today }).eq("id", created.id).eq("user_id", userId);
  }
  return finish(supabase, userId);
}

// ─── Done ─────────────────────────────────────────────────────────────────────

/** Finish (or skip) setup and go to Today. */
export async function finishSetup(): Promise<StepState> {
  const { supabase, userId } = await signedIn();
  return finish(supabase, userId);
}

async function finish(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<StepState> {
  const { error } = await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", userId).is("onboarded_at", null);
  if (error) return { error: "Couldn't finish setup. Try again." };
  // No redirect() here: the browser's router can reuse the app shell it fetched before setup was
  // done, which sends it straight back to /welcome. The page does a full load of Today instead.
  return { done: true };
}
