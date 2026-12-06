"use server";

import { revoke } from "@/lib/gmail/google";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type DeleteState = { error?: string } | null;

/**
 * Delete the account and everything in it (every table cascades from auth.users). Needs the
 * server's secret key; the user confirms by typing "delete".
 */
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== "delete") {
    return { error: 'Type "delete" to confirm.' };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return { error: "Sign in again, then try again." };
  const admin = createAdminClient();
  if (!admin) return { error: "Account deletion isn't set up on this server. Email the site owner to delete your account." };

  // Revoke Gmail access at Google first: deleting the row alone would leave the grant live.
  const { data: google } = await admin.from("google_accounts").select("refresh_token").eq("user_id", userId);
  await Promise.all((google ?? []).map((g) => revoke(g.refresh_token)));

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("[account] delete failed", error.message);
    return { error: "Couldn't delete your account. Nothing was removed. Try again." };
  }
  await supabase.auth.signOut();
  redirect("/goodbye");
}
