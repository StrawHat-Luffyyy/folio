/*
 * What each plan includes, for the server and the browser. Who has which plan is only ever asked of
 * Clerk: here for the signed-in user, and in owner.ts for the owner of a published page.
 */

export type Plan = "free" | "pro";

/** The plan's key in Clerk. */
export const PRO = "pro";

/** On Clerk's checkout, so that we can see it open. */
export const CHECKOUT_CLASS = "folio-checkout";

/** AI edits a month. A first draft, a template fill and a chat edit are one each. */
export const AI_EDITS: Record<Plan, number> = { free: 10, pro: 200 };

/** How many days back views go. For Pro that is everything PostHog still has. */
export const STATS_DAYS: Record<Plan, number> = { free: 7, pro: 3650 };

/** The signed-in user's plan. `has` is the one from Clerk's `auth()` or `useAuth()`. */
export const planOf = (has: (check: { plan: string }) => boolean): Plan => (has({ plan: PRO }) ? "pro" : "free");

/** The month an AI edit counts for, in UTC, such as 2027-01. */
export const monthOf = (date: Date) => date.toISOString().slice(0, 7);

/** The day the count starts again, such as 1 February. */
export const resetDay = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/** What someone is told who has none left. */
export const noneLeft = (plan: Plan, now: Date) =>
  `You’ve used all ${AI_EDITS[plan]} AI edits for this month. You get ${AI_EDITS[plan]} new ones on ${resetDay(now)}.`;

/** What Pro adds, in the words we use everywhere. */
export const PRO_INCLUDES = [
  `${AI_EDITS.pro} AI edits a month`,
  "Full visitor history, by source",
  "Remove the “Made with Folio” badge",
];

/**
 * Where someone goes back to after paying: a site's id for its editor, `views-` and the id for its page on the
 * dashboard, or `new` for a site that couldn't be started.
 */
export const pricingPath = (from: "paywall" | "settings", back?: string) =>
  `/pricing?from=${from}${back ? `&back=${encodeURIComponent(back)}` : ""}`;
