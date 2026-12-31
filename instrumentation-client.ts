import posthog from "posthog-js";
import {
  missingConfigMessage,
  posthogHost,
  posthogToken,
} from "@/lib/analytics/config";
import { withBaseProperties } from "@/lib/analytics/events";

// This runs on every page Next.js renders. Published sites at /s/ must never load
// PostHog, so they have to be served by a route handler that returns plain HTML.

const problem = missingConfigMessage();

if (posthogToken && !problem) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: "2026-08-30",
    capture_exceptions: true,
    before_send: withBaseProperties,
  });
} else if (process.env.NODE_ENV === "development") {
  console.error(problem);
}
