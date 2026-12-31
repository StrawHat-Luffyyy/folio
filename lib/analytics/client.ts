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
