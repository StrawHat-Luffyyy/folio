"use server";

import { auth } from "@clerk/nextjs/server";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { reportServerError, trackServer } from "@/lib/analytics/server";
import { deleteOldImages } from "@/lib/site/image-store";
import { addressTag, siteTag } from "@/lib/site/live";
import { changeSlug, deleteSite, savePageInfo, unpublishSite } from "@/lib/site/store";

/* The store checks that the site belongs to the user. Each of these gives what went wrong, or null. */

const loggedOut = "You’re logged out. Log in again, then try once more.";
const notYours = "This site isn’t in your account.";

/** Moves a site to another address. */
export async function saveAddress(siteId: string, slug: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return loggedOut;
  const result = await changeSlug(userId, siteId, slug);
  if (result.status === "refused") return result.reason;
  // The first takes the page off the old address. The second forgets that nothing was at the new one.
  updateTag(siteTag(siteId));
  updateTag(addressTag(slug));
  refresh();
  return null;
}

/**
 * Saves the title and description to the draft. Visitors get them with the next publish. `revision` is
 * the one on the user's screen.
 */
export async function saveInfo(
  siteId: string,
  revision: number,
  title: string,
  description: string,
): Promise<{ revision: number } | { problem: string }> {
  const { userId } = await auth();
  if (!userId) return { problem: loggedOut };
  const result = await savePageInfo(userId, siteId, revision, { title, description });
  if (result.status === "refused") return { problem: result.reason };
  trackServer(userId, "site_edited", { site_id: siteId, method: "hand", kind: "page_info" });
  refresh();
  return { revision: result.revision };
}

export async function unpublish(siteId: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return loggedOut;
  if (!(await unpublishSite(userId, siteId))) return notYours;
  updateTag(siteTag(siteId));
  refresh();
  return null;
}

/** Deletes a site for good, then goes to the dashboard. */
export async function remove(siteId: string): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return loggedOut;
  if (!(await deleteSite(userId, siteId))) return notYours;
  updateTag(siteTag(siteId));
  // The site is gone either way, so this doesn't hold anyone up. The dashboard tries again if it fails.
  after(() => deleteOldImages(userId).catch((error) => reportServerError(error, userId)));
  redirect("/dashboard");
}
