import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { PostHog } from "posthog-node";
import { missingConfigMessage, posthogHost, posthogToken } from "./config";
import {
  AI_GENERATION,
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
  after(() => sendServer(distinctId, event, properties, onceAt));
}

/** The same, sent now. For a streamed response, which can go on after `after` is too late to call. */
export async function sendServer<E extends AppEvent>(
  distinctId: string,
  event: E,
  properties: AnalyticsEvents[E],
  onceAt?: Date,
) {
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
}

export type Generation = {
  userId: string;
  siteId: string;
  /** One build or edit. All of its calls share it. */
  traceId: string;
  name: string;
  /** 1, or more when other models or tries failed before it. */
  attempt: number;
  provider: string;
  model: string;
  /** US dollars for one token, when we know them. */
  price?: { input: number; output: number; cachedInput?: number };
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  reasoningTokens?: number;
  cachedTokens?: number;
  /** One of our own names for what went wrong, never the provider's message. */
  error?: string;
  status?: number;
};

/** Traces on their way to PostHog, with the id of their build or edit. */
const sending = new Map<Promise<void>, string>();

/**
 * Traces one call to a model in PostHog's LLM analytics. It has no field for what was asked or
 * answered, so that text can't end up there. It doesn't hold up the build or edit, which has to
 * wait for `tracesSent` before it ends.
 */
export function traceGeneration(call: Generation) {
  const trace = sendTrace(call).finally(() => sending.delete(trace));
  sending.set(trace, call.traceId);
}

/**
 * Waits for the traces of one build or edit. A serverless function can freeze after its response, and
 * what wasn't sent by then is lost.
 */
export async function tracesSent(traceId: string): Promise<void> {
  await Promise.all([...sending].filter(([, id]) => id === traceId).map(([trace]) => trace));
}

async function sendTrace(call: Generation) {
  try {
    await getPostHogServer()?.captureAiImmediate({
      distinctId: call.userId,
      event: AI_GENERATION,
      properties: {
        site_id: call.siteId,
        $ai_trace_id: call.traceId,
        $ai_span_name: call.name,
        attempt: call.attempt,
        $ai_provider: call.provider,
        $ai_model: call.model,
        $ai_latency: call.latencyMs / 1000,
        $ai_input_tokens: call.inputTokens ?? 0,
        $ai_output_tokens: call.outputTokens ?? 0,
        $ai_reasoning_tokens: call.reasoningTokens ?? 0,
        $ai_cache_read_input_tokens: call.cachedTokens ?? 0,
        $ai_is_error: call.error !== undefined,
        ...(call.error !== undefined && { $ai_error: call.error }),
        ...(call.status !== undefined && { $ai_http_status: call.status }),
        ...(call.price && {
          $ai_input_token_price: call.price.input,
          $ai_output_token_price: call.price.output,
          ...(call.price.cachedInput !== undefined && { $ai_cache_read_token_price: call.price.cachedInput }),
        }),
      },
    });
  } catch (error) {
    console.warn("Could not trace an AI call in PostHog", error);
  }
}

/** The same text always gives the same UUID. */
function stableUuid(text: string) {
  const hex = createHash("sha256").update(text).digest("hex");
  // Version 8 is the UUID format for ids made this way.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Reports an error that was caught, so it wouldn't be reported by itself. */
export async function reportServerError(error: unknown, userId: string) {
  console.error(error);
  try {
    await getPostHogServer()?.captureExceptionImmediate(error, userId);
  } catch {
    // It's in the server's own log.
  }
}
