"use server";

import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { updateTag } from "next/cache";
import { planTag, proSince } from "@/lib/billing/owner";
import type { Plan } from "@/lib/billing/plan";
import { trackServer } from "./server";

/**
 * Someone's plan changed: their pages get or lose the badge, and the first time they become Pro is sent as
 * `subscription_started`, once per account. The browser can call this at any time, so everything comes from Clerk.
 * `planSeen` on the user only says what was handled last, and never decides what they get. It has the day Pro began,
 * because Pro can end and begin again without the app noticing. Returns the plan.
 */
export async function recordPlan(): Promise<Plan | null> {
  const user = await currentUser();
  if (!user) return null;
  const since = await proSince(user.id);
  const plan = since ? "pro" : "free";
  const { planSeen = "free", subscriptionRecorded } = user.publicMetadata;
  const seen = since ? `pro-${since.getTime()}` : "free";
  const isFirst = since && !subscriptionRecorded;
  if (planSeen === seen && !isFirst) return plan;
  updateTag(planTag(user.id));

  // Marked first: a lost event is better than counting someone twice.
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(user.id, {
    publicMetadata: { planSeen: seen, ...(isFirst && { subscriptionRecorded: true }) },
  });
  if (isFirst) {
    // Two tabs can both get past the flag, so PostHog is also told this happens once.
    const at = Number.isNaN(since.getTime()) ? new Date() : since;
    trackServer(user.id, "subscription_started", { plan: "pro" }, at);
  }
  return plan;
}
