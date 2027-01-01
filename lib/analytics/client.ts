import posthog from "posthog-js";
import type { AnalyticsEvents, AppEvent } from "./events";

/** Sends an event from the browser. */
export function track<E extends AppEvent>(
  event: E,
  properties: AnalyticsEvents[E],
) {
  posthog.capture(event, properties);
}

/** Reports an error the browser code caught itself. Uncaught ones are automatic. */
export function reportError(error: unknown) {
  posthog.captureException(error);
}

/** The current visitor's PostHog id. */
export function getVisitorId() {
  return posthog.get_distinct_id();
}

/** Clerk's user ids start with this. PostHog's own anonymous ids never do. */
const userIdPrefix = "user_";

/** Joins this visitor's anonymous events to their account. Safe to repeat. */
export function identifyVisitor(userId: string) {
  // PostHog can't go from one account straight to another.
  if (getVisitorId() !== userId) forgetVisitor();
  posthog.identify(userId);
}

/** After signing out, later events belong to a new anonymous visitor. */
export function forgetVisitor() {
  if (getVisitorId()?.startsWith(userIdPrefix)) posthog.reset();
}
