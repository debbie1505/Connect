import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getVillage } from "@/lib/village";
import { compactPaths, villageProblem, type SavedPaths, type VillageProblem } from "@/lib/village-data";

const STALE_MS = 7 * 24 * 60 * 60 * 1000;
/** At most this many Village lookups per page load, so a long queue can't stall the page. */
const MAX_PER_LOAD = 8;

type WithPaths = { id: string; linkedin_url: string | null; village_paths: SavedPaths | null; village_checked_at: string | null };

/**
 * Fills in Village intro paths for targets that have a LinkedIn link and no recent result, saving
 * them on the target. Village charges 2 credits per person with paths (0 for no paths, and 0 for
 * anyone looked up in the last 30 days), so a weekly refresh is nearly always free.
 * Returns the targets with fresh paths, plus a problem to show if Village refused.
 */
export async function withVillagePaths<T extends WithPaths>(targets: T[]): Promise<{ targets: T[]; problem: VillageProblem | null }> {
  const village = await getVillage();
  if (!village) return { targets, problem: null };

  const now = Date.now();
  const stale = targets
    .filter((t) => t.linkedin_url && (!t.village_checked_at || now - Date.parse(t.village_checked_at) > STALE_MS))
    .slice(0, MAX_PER_LOAD);
  if (!stale.length) return { targets, problem: null };

  const results = await Promise.allSettled(
    stale.map(async (t) => ({ id: t.id, saved: compactPaths(await village.people.paths(t.linkedin_url!, { timeoutMs: 15_000 })) })),
  );

  const supabase = await createClient();
  const fresh = new Map<string, SavedPaths>();
  let problem: VillageProblem | null = null;
  const checkedAt = new Date().toISOString();
  await Promise.all(
    results.map(async (r) => {
      if (r.status === "rejected") {
        // A profile Village doesn't know is an answer ("no paths"), not a failure.
        if ((r.reason as { code?: string })?.code !== "not_found") {
          problem ??= villageProblem(r.reason);
          return;
        }
      }
      const id = r.status === "fulfilled" ? r.value.id : stale[results.indexOf(r)].id;
      const saved = r.status === "fulfilled" ? r.value.saved : { count: 0, paths: [] };
      fresh.set(id, saved);
      await supabase.from("targets").update({ village_paths: saved, village_checked_at: checkedAt }).eq("id", id);
    }),
  );

  return {
    targets: targets.map((t) => (fresh.has(t.id) ? { ...t, village_paths: fresh.get(t.id)!, village_checked_at: checkedAt } : t)),
    problem,
  };
}
