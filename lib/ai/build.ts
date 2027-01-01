import "server-only";
import { reportServerError, sendServer } from "@/lib/analytics/server";
import { isFinished, type Build, type BuildEvent } from "@/lib/site/build";
import { canvasCss } from "@/lib/site/render";
import { finishRequest, reserveRequest, saveBuild, type SavedSite } from "@/lib/site/store";
import { SiteError, type Site } from "@/lib/site/types";
import { applyBrief, askForBrief } from "./brief";
import { AiError } from "./generate";
import { addSection } from "./section";

/**
 * Builds a page from its prompt, or carries on where a build stopped. Each step is saved before it
 * is sent, so what people have seen is still there after a refresh.
 */
export async function* runBuild({
  userId,
  siteId,
  saved,
  signal,
}: {
  userId: string;
  siteId: string;
  /** The user's own site, from `getSite`. */
  saved: SavedSite & { build: Build };
  signal: AbortSignal;
}): AsyncGenerator<BuildEvent> {
  let { site, revision, build } = saved;
  if (isFinished(build)) {
    yield { type: "done" };
    return;
  }
  const { requestId } = build;
  if (!(await reserveRequest({ id: requestId, userId, siteId, kind: "build" }))) {
    yield {
      type: "failed",
      message: "This site is already being built, maybe in another tab. Reload in a minute to see it.",
    };
    return;
  }

  const job = { userId, siteId, requestId, signal };
  const before = { ms: build.activeMs, at: performance.now() };
  // Hand edits came before this, so Undo has to be able to go back to them.
  let step = saved.past.length > 0 ? site : undefined;
  let outcome: "completed" | "failed" = "failed";

  async function save(next: Site, progress: Partial<Build>): Promise<BuildEvent> {
    build = { ...build, ...progress, activeMs: Math.round(before.ms + performance.now() - before.at) };
    const savedAs = await saveBuild(userId, siteId, { revision, site: next, build, step });
    if (savedAs === null) {
      throw new SiteError("This site was changed somewhere else, such as in another tab. Reload to carry on.");
    }
    site = next;
    revision = savedAs;
    step = undefined;
    return { type: "saved", build, site, revision, css: await canvasCss(site, saved.past) };
  }

  try {
    if (!build.brief) {
      const { output } = await askForBrief(job, build.prompt);
      const { site: styled, brief } = applyBrief(site, output);
      yield await save(styled, { brief });
    }
    let model = "";
    while (build.brief && !isFinished(build)) {
      const next = await addSection(job, { site, prompt: build.prompt, brief: build.brief, index: build.done });
      model = next.model;
      yield await save(next.site, { done: build.done + 1 });
    }
    outcome = "completed";
    await finishRequest(userId, requestId, outcome);
    await sendServer(userId, "site_generated", {
      site_id: siteId,
      start: "prompt",
      template: null,
      model,
      variant: null,
      duration_ms: build.activeMs,
    });
    yield { type: "done" };
  } catch (error) {
    if (signal.aborted) return;
    const isExpected = error instanceof AiError || error instanceof SiteError;
    if (!isExpected) await reportServerError(error, userId);
    yield {
      type: "failed",
      message: isExpected ? error.message : "Something went wrong while building. Try again in a moment.",
    };
  } finally {
    // Also when nobody is listening any more. The next Continue can then take it up at once.
    if (outcome === "failed") await finishRequest(userId, requestId, outcome);
  }
}
