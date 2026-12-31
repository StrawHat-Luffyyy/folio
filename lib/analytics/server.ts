import "server-only";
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
 * `distinctId` is the signed-in user's Clerk id.
 */
export function trackServer<E extends AppEvent>(
  distinctId: string,
  event: E,
  properties: AnalyticsEvents[E],
) {
  after(async () => {
    try {
      await getPostHogServer()?.captureImmediate({
        distinctId,
        event,
        properties,
      });
    } catch (error) {
      console.warn(`Could not send ${event} to PostHog`, error);
    }
  });
}
