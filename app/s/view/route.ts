import { after } from "next/server";
import { readView, sendView } from "@/lib/analytics/views";

/** Counts a view of a published site. The answer is always the same, and doesn't wait for PostHog. */
export async function POST(request: Request) {
  const view = await readView(request);
  if (view) after(() => sendView(view));
  return new Response(null, { status: 204 });
}
