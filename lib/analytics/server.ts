import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { PostHog } from "posthog-node";
import { missingConfigMessage, posthogHost, posthogToken } from "./config";
import {
  type AnalyticsEvents,
  type AppEvent,
  withBaseProperties,
} from "./events";

let client: PostHog | null = null;

/** One client per process, or null when PostHog isn't configured. */
export function getPostHogServer(): PostHog | null {
  if (!posthogToken || missingConfigMessage()) return null;
  client ??= new PostHog(posthogToken, {
    host: posthogHost,
    // Serverless functions can freeze after the response, so never batch.
    flushAt: 1,
    flushInterval: 0,
    before_send: withBaseProperties,
    // The edge runtime can't listen for uncaught errors.
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
  });
  return client;
}

/**
 * Sends an event from a server action, route handler or server component.
 * It goes out after the response, so analytics never slows down or breaks a request.
 *
 * `distinctId` is the signed-in user's Clerk id. For an event that can happen only once
 * per user, pass `onceAt`, a time that never changes: PostHog then drops any repeats.
 */
export function trackServer<E extends AppEvent>(
  distinctId: string,
  event: E,
  properties: AnalyticsEvents[E],
  onceAt?: Date,
) {
  after(async () => {
    try {
      await getPostHogServer()?.captureImmediate({
        distinctId,
        event,
        properties,
        // PostHog treats events as repeats only if the id and the time both match.
        ...(onceAt && { uuid: stableUuid(`${event}:${distinctId}`), timestamp: onceAt }),
      });
    } catch (error) {
      console.warn(`Could not send ${event} to PostHog`, error);
    }
  });
}

/** The same text always gives the same UUID. */
function stableUuid(text: string) {
  const hex = createHash("sha256").update(text).digest("hex");
  // Version 8 is the UUID format for ids made this way.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
