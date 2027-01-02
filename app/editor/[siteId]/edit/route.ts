import { randomUUID } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { editTarget } from "@/lib/ai/edit";
import { AiError } from "@/lib/ai/generate";
import { reportServerError, tracesSent } from "@/lib/analytics/server";
import { AI_EDITS, planOf } from "@/lib/billing/plan";
import { MAX_REQUEST, targetShape, type EditAnswer } from "@/lib/site/ask";
import { canvasCss } from "@/lib/site/render";
import { finishRequest, getSite, reserveRequest, usedEdits } from "@/lib/site/store";
import { SiteError } from "@/lib/site/types";

/** `editTarget` stops well before this, so there is time to say so. */
export const maxDuration = 300;

const body = z.object({
  target: targetShape,
  request: z.string().trim().min(1).max(MAX_REQUEST),
});

/**
 * Asks the AI for a change to one part of the user's own site. It answers with the new HTML and
 * saves nothing: the editor applies it like any other edit, so it is one undo step. A server action
 * would hold up autosave, because Next.js runs those one at a time.
 */
export async function POST(request: Request, { params }: RouteContext<"/editor/[siteId]/edit">) {
  const { userId, has } = await auth();
  if (!userId) return new Response("Signed out", { status: 401 });
  const { siteId } = await params;
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response("Bad request", { status: 400 });
  const saved = await getSite(userId, siteId);
  if (!saved) return new Response("Not found", { status: 404 });

  const answer = (content: EditAnswer) =>
    Response.json(content, { headers: { "Cache-Control": "private, no-store" } });

  const requestId = randomUUID();
  const plan = planOf(has);
  const reservation = await reserveRequest({ id: requestId, userId, siteId, kind: "edit" }, AI_EDITS[plan]);
  if (reservation === "limit") return answer({ status: "limit", plan, used: await usedEdits(userId) });
  let outcome: "completed" | "failed" = "failed";
  try {
    const { site, past, build } = saved;
    const edit = await editTarget(
      { userId, siteId, requestId, signal: request.signal },
      { site, ...input.data, direction: build?.brief?.direction },
    );
    if ("note" in edit) return answer({ status: "note", note: edit.note });
    // Also for the page as it is now, because Undo brings that back.
    const css = await canvasCss(edit.site, [...past, site]);
    // This one is still reserved, so it's in there already.
    const used = await usedEdits(userId);
    outcome = "completed";
    const { before, html, changes, model } = edit;
    return answer({ status: "changed", before, html, changes, model, css, used });
  } catch (error) {
    const isExpected = error instanceof AiError || error instanceof SiteError;
    if (!isExpected) await reportServerError(error, userId);
    return answer({
      status: "problem",
      problem: isExpected ? error.message : "Something went wrong. Try again in a moment.",
    });
  } finally {
    await Promise.all([finishRequest(userId, requestId, outcome), tracesSent(requestId)]);
  }
}
