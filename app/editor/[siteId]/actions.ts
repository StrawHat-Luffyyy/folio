"use server";

import { auth } from "@clerk/nextjs/server";
import { updateTag } from "next/cache";
import { trackServer } from "@/lib/analytics/server";
import { planTag } from "@/lib/billing/owner";
import type { Save, SaveResult } from "@/lib/site/autosave";
import { addressTag, siteTag } from "@/lib/site/live";
import { slugProblem, slugProblems } from "@/lib/site/slug";
import { isSlugFree, ownsSite, publishSite, saveSite, type PublishResult } from "@/lib/site/store";

/** Saves what changed in the editor. The store checks that the site belongs to this user. */
export async function save(changes: Save): Promise<SaveResult> {
  const { userId } = await auth();
  return userId ? saveSite(userId, changes) : { status: "signed-out" };
}

/** What is wrong with a name for a site's address, or null if it can have it. */
export async function checkSlug(siteId: string, slug: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return "You’re logged out. Log in again to check this name.";
  const problem = slugProblem(slug);
  if (problem) return problem;
  // Otherwise this would tell which address someone else's site has.
  if (!(await ownsSite(userId, siteId))) return "This site isn’t in your account.";
  return (await isSlugFree(siteId, slug)) ? null : slugProblems.taken;
}

/** Makes the saved page live. `slug` is the address to take with the first publish. */
export async function publish(siteId: string, revision: number, slug?: string): Promise<PublishResult> {
  const { userId } = await auth();
  if (!userId) return { status: "refused", reason: "You’re logged out. Log in again, then publish." };
  const result = await publishSite(userId, siteId, revision, slug);
  if (result.status !== "published") return result;
  // Also when it was live already. The last try could have stopped right before this.
  updateTag(siteTag(siteId));
  updateTag(addressTag(result.slug));
  // After a change of plan, publishing is a way to see it right away.
  updateTag(planTag(userId));
  if (result.isNew) trackServer(userId, "site_published", { site_id: siteId, first_publish: result.isFirst });
  return result;
}
