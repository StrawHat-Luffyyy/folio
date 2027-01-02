import { auth } from "@clerk/nextjs/server";
import { runBuild } from "@/lib/ai/build";
import { planOf } from "@/lib/billing/plan";
import type { BuildEvent } from "@/lib/site/build";
import { getSite } from "@/lib/site/store";

/** `runBuild` stops itself before this. What is done by then is saved, and Continue does the rest. */
export const maxDuration = 300;

/** Builds the user's own site from its saved prompt and streams each step as a line of JSON. */
export async function POST(request: Request, { params }: RouteContext<"/editor/[siteId]/build">) {
  const { userId, has } = await auth();
  if (!userId) return new Response("Signed out", { status: 401 });
  const { siteId } = await params;
  const saved = await getSite(userId, siteId);
  if (!saved?.build) return new Response("Not found", { status: 404 });

  // One controller that the stream holds on to. A signal made with `AbortSignal.any` can be garbage
  // collected while a model is still working, and then leaving the page wouldn't stop it.
  const stop = new AbortController();
  const { signal } = stop;
  if (request.signal.aborted) stop.abort();
  else request.signal.addEventListener("abort", () => stop.abort(), { once: true });
  const events = runBuild({ userId, siteId, plan: planOf(has), saved: { ...saved, build: saved.build }, signal });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: BuildEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        for await (const event of events) send(event);
        if (!signal.aborted) controller.close();
      } catch (error) {
        if (!signal.aborted) controller.error(error);
      }
    },
    cancel: () => stop.abort(),
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
