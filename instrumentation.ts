import { createOnRequestError } from "@posthog/next";
import {
  missingConfigMessage,
  posthogHost,
  posthogToken,
} from "@/lib/analytics/config";
import { baseProperties, withBaseProperties } from "@/lib/analytics/events";

export async function register() {
  const problem = missingConfigMessage();
  if (problem) {
    if (process.env.NODE_ENV === "development") console.warn(problem);
    return;
  }
  // Starting the client also starts reporting uncaught errors.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getPostHogServer } = await import("@/lib/analytics/server");
    getPostHogServer();

    // Exports only the lines written through logInfo/logError. Not awaited, so
    // a slow PostHog host can't hold up boot; flush once at shutdown.
    const { logInfo, flushLogs } = await import("@/lib/analytics/logger");
    logInfo("folio server started", {
      "deployment.environment": baseProperties.environment,
    });
    process.once("SIGTERM", () => {
      void flushLogs();
    });
  }
}

// Errors thrown in server components, route handlers and server actions.
export const onRequestError = createOnRequestError({
  apiKey: posthogToken,
  host: posthogHost,
  disabled: missingConfigMessage() !== null,
  serverOptions: { before_send: withBaseProperties },
});
