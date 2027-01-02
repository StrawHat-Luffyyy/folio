"use server";

import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { updateTag } from "next/cache";
import { planTag, proSince } from "@/lib/billing/owner";
import { trackServer } from "./server";

/**
 * Sends `subscription_started` once per account, and takes the badge off their pages. The browser can
 * call this at any time, so everything comes from Clerk and a flag on the user keeps it to one event.
 */
export async function recordSubscription() {
  const user = await currentUser();
  if (!user || user.publicMetadata.subscriptionRecorded) return;
  const since = await proSince(user.id);
  if (!since) return;
  updateTag(planTag(user.id));

  // Marked first: a lost event is better than counting someone twice.
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(user.id, { publicMetadata: { subscriptionRecorded: true } });
  // Two tabs can both get past the flag, so PostHog is also told this happens once.
  trackServer(user.id, "subscription_started", { plan: "pro" }, since);
}
