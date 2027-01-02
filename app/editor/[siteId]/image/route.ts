import { auth } from "@clerk/nextjs/server";
import { reportServerError } from "@/lib/analytics/server";
import { ADDRESS_TYPE, imageProblems, MAX_UPLOAD, type UploadAnswer } from "@/lib/site/image";
import { downloadImage, readUpToLimit } from "@/lib/site/image-download";
import { storeImage } from "@/lib/site/image-store";
import { ownsSite } from "@/lib/site/store";
import { SiteError } from "@/lib/site/types";

export const maxDuration = 60;
/** Leaves time to say that it didn't work. */
const LIMIT = 45_000;

/**
 * Stores an image for the user's own site and answers with its address. The request's body is the
 * file, or the address of one on the web. The site isn't changed here: the editor does that, so it
 * is one undo step like any edit.
 */
export async function POST(request: Request, { params }: RouteContext<"/editor/[siteId]/image">) {
  const { userId } = await auth();
  if (!userId) return new Response("Signed out", { status: 401 });
  const { siteId } = await params;
  if (!(await ownsSite(userId, siteId))) return new Response("Not found", { status: 404 });

  const answer = (content: UploadAnswer) =>
    Response.json(content, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(LIMIT)]);
    const body = await readBody(request);
    const isAddress = request.headers.get("Content-Type") === ADDRESS_TYPE;
    const file = isAddress ? await downloadImage(new TextDecoder().decode(body), signal) : body;
    const image = await storeImage(userId, siteId, file, signal);
    return answer({ status: "uploaded", ...image });
  } catch (error) {
    if (error instanceof SiteError) return answer({ status: "problem", problem: error.message });
    // Someone who left the editor isn't an error.
    if (!request.signal.aborted) await reportServerError(error, userId);
    return answer({ status: "problem", problem: imageProblems.failed });
  }
}

async function readBody(request: Request): Promise<Uint8Array> {
  if (Number(request.headers.get("Content-Length")) > MAX_UPLOAD) throw new SiteError(imageProblems.size);
  // In Node.js it can be looped over. The types are those of browsers, where not all can.
  const body = request.body as (ReadableStream<Uint8Array> & AsyncIterable<Uint8Array>) | null;
  return body ? readUpToLimit(body) : new Uint8Array();
}
