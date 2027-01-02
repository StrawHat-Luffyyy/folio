import type { TemplateId } from "@/lib/site/templates/list";

/**
 * Every analytics event Folio sends, in one place. Add or change events here and
 * send them with `track` (browser) or `trackServer` (server), never by name elsewhere.
 *
 * Properties must never contain prompt text or page content.
 */

type ModelVariant = "strong" | "fast";

export type AnalyticsEvents = {
  // The funnel, in order
  prompt_submitted: {
    source: "landing" | "dashboard" | "template";
    used_chip: boolean;
    template: TemplateId | null;
    /** 0 when someone takes a template as it is. */
    prompt_length: number;
  };
  signed_up: {
    /** How they signed up, as Clerk names it, e.g. "google" or "email". */
    method: string;
  };
  site_generated: {
    site_id: string;
    start: "prompt" | "template";
    template: TemplateId | null;
    model: string;
    /** The first-draft-model variant, or null when the build wasn't in the experiment. */
    variant: ModelVariant | null;
    /** True if the first choice of model couldn't write all of it. Leave these out of the experiment. */
    used_fallback: boolean;
    duration_ms: number;
  };
  site_edited: {
    site_id: string;
    /** Chat edits send this as well as ai_edit_applied. */
    method: "hand" | "ai";
    kind: "text" | "style" | "image" | "link" | "theme" | "section" | "page_info";
  };
  site_published: {
    site_id: string;
    first_publish: boolean;
  };

  // Everything else
  ai_edit_applied: {
    site_id: string;
    scope: "page" | "section" | "element";
    change_count: number;
    model: string;
  };
  /** A visitor opened a published site. Only views.ts sends it, without a person. Leave it out of charts of all events. */
  site_viewed: {
    site_id: string;
    /** The host only. */
    referrer: string | null;
    utm_source: string | null;
  };
  paywall_shown: {
    reason: "ai_edits" | "badge" | "stats" | "manual";
  };
  checkout_started: {
    source: "paywall" | "pricing" | "settings";
  };
  subscription_started: {
    plan: "pro";
  };

  /** Sent only by the /dev/analytics page. */
  test_event: {
    origin: "browser" | "server";
  };
};

/** What `track` and `trackServer` send: events of our own users. */
export type AppEvent = Exclude<keyof AnalyticsEvents, "site_viewed">;

/** Each call to a model. Its properties are PostHog's own, filled in by `traceGeneration`. */
export const AI_GENERATION = "$ai_generation";

/** Added to everything we send, including pageviews and errors. */
export const baseProperties = {
  // Set in next.config.ts. Only the production deployment counts as prod.
  environment: process.env.NEXT_PUBLIC_APP_ENV === "prod" ? "prod" : "dev",
  /** True for test traffic, such as AI users. Nothing sets it yet. */
  simulated: false,
} as const;

/** A PostHog `before_send` hook that adds the base properties to every event. */
export function withBaseProperties<
  T extends { properties?: Record<string, unknown> } | null,
>(event: T): T {
  if (event) event.properties = { ...event.properties, ...baseProperties };
  return event;
}
