import "server-only";
import { isId } from "@/lib/site/store";
import type { AnalyticsEvents } from "./events";
import { getPostHogServer } from "./server";
import { cleanHost, cleanTag } from "./sources";

/*
 * Views of published sites. This is the only code that sends `site_viewed`, so moving views to a
 * project or a tool of their own changes nothing else.
 */

type View = AnalyticsEvents["site_viewed"];

const MAX_BYTES = 1000;
const BOT =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|scrap|fetch|curl|wget|python|axios|java\/|go-http|facebookexternalhit|whatsapp|embedly|pingdom/i;

/** Reads what the counter on a published page reports. Null if it doesn't look like a visitor's browser. */
export async function readView(request: Request): Promise<View | null> {
  const { headers } = request;
  const host = headers.get("host");
  const agent = headers.get("user-agent");
  if (!host || !agent || BOT.test(agent)) return null;
  // Browsers always send this with a POST, and a page can't change it.
  if (!URL.canParse(headers.get("origin") ?? "") || new URL(headers.get("origin")!).host !== host) return null;
  if (Number(headers.get("content-length")) > MAX_BYTES) return null;
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BYTES) return null;

  let sent: unknown;
  try {
    sent = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof sent !== "object" || sent === null) return null;
  const { site, source, referrer } = sent as Record<string, unknown>;
  if (typeof site !== "string" || !isId(site)) return null;
  return { site_id: site, utm_source: cleanTag(source), referrer: cleanHost(referrer, host) };
}

/** Sends one view. It belongs to nobody: each has an id of its own, and PostHog makes no person for it. */
export async function sendView(view: View): Promise<void> {
  try {
    await getPostHogServer()?.captureImmediate({
      distinctId: crypto.randomUUID(),
      event: "site_viewed",
      properties: { ...view, $process_person_profile: false },
      disableGeoip: true,
    });
  } catch (error) {
    console.warn("Could not send site_viewed to PostHog", error);
  }
}
