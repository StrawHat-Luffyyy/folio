import { auth } from "@clerk/nextjs/server";
import { reportServerError } from "@/lib/analytics/server";
import { imageProblems, MAX_UPLOAD, type UploadAnswer } from "@/lib/site/image";
import { storeImage } from "@/lib/site/image-store";
import { ownsSite } from "@/lib/site/store";
import { SiteError } from "@/lib/site/types";

export const maxDuration = 60;
/** Leaves time to say that it didn't work. */
const LIMIT = 45_000;

/**
 * Stores an image for the user's own site and answers with its address. The request's body is the
 * file. The site isn't changed here: the editor does that, so it is one undo step like any edit.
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
    const image = await storeImage(userId, siteId, await readFile(request), signal);
    return answer({ status: "uploaded", ...image });
  } catch (error) {
    if (error instanceof SiteError) return answer({ status: "problem", problem: error.message });
    // Someone who left the editor isn't an error.
    if (!request.signal.aborted) await reportServerError(error, userId);
    return answer({ status: "problem", problem: imageProblems.failed });
  }
}

/** Counts what really arrives. The length a request says it has can be wrong or missing. */
async function readFile(request: Request): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let size = 0;
  if (Number(request.headers.get("Content-Length")) > MAX_UPLOAD) throw new SiteError(imageProblems.size);
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_UPLOAD) {
      await reader.cancel();
      throw new SiteError(imageProblems.size);
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
