import "server-only";
import { createClerkClient } from "@clerk/nextjs/server";
import { PRO, type Plan } from "./plan";

/*
 * Plans asked of Clerk's server, for when nobody is signed in to ask about, or when it has to be sure.
 * Unlike `clerkClient()`, this one reads nothing from the request, so a kept page can use it.
 */

const TIMEOUT = 5000;

/** Everything kept about a user's plan. */
export const planTag = (userId: string) => `plan:${userId}`;

/** Since when someone has Pro, or null if they don't. An invalid date if Clerk sent none. It throws if Clerk doesn't answer. */
export async function proSince(userId: string): Promise<Date | null> {
  const clerk = createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY,
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  });
  const items = await inTime(
    clerk.billing.getUserBillingSubscription(userId).then(
      ({ subscriptionItems }) => subscriptionItems,
      (error) => {
        // Someone who never had a subscription.
        if ((error as { status?: unknown } | null)?.status === 404) return [];
        throw error;
      },
    ),
  );
  const pro = items.find(
    ({ plan, status, periodEnd }) =>
      plan?.slug === PRO &&
      // While Clerk tries a failed payment again, they keep it. Cancelled, it's theirs until what they paid for ends.
      (status === "active" || status === "past_due" || (status === "canceled" && (periodEnd ?? 0) > Date.now())),
  );
  if (!pro) return null;
  // `new Date(null)` would be 1970.
  return new Date(Number.isFinite(pro.createdAt) ? pro.createdAt : NaN);
}

/** The plan of a published page's owner. Null if Clerk doesn't answer. */
export async function ownerPlan(userId: string): Promise<Plan | null> {
  try {
    return (await proSince(userId)) ? "pro" : "free";
  } catch (error) {
    console.warn("Could not ask Clerk for a plan", error);
    return null;
  }
}

async function inTime<T>(answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Clerk took too long")), TIMEOUT);
  });
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}
