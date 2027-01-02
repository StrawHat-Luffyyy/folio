import "server-only";
import { reportServerError, sendServer, tracesSent } from "@/lib/analytics/server";
import { AI_EDITS, type Plan } from "@/lib/billing/plan";
import { isFinished, type Build, type BuildEvent } from "@/lib/site/build";
import { canvasCss } from "@/lib/site/render";
import { finishRequest, getSite, reserveRequest, saveBuild, usedEdits, type SavedSite } from "@/lib/site/store";
import { SiteError, type Site } from "@/lib/site/types";
import { applyBrief, askForBrief } from "./brief";
import { applyPlan, askForPlan, fillSection } from "./fill";
import { AiError, timeLimit } from "./generate";
import { addSection } from "./section";
import { askForSketch } from "./sketch";

/** The route may take 300 seconds. What isn't done by now, Continue does. */
const LIMIT = 250_000;

/**
 * Builds a page from its prompt, or carries on where a build stopped. Each step is saved before it
 * is sent, so what people have seen is still there after a refresh.
 */
export async function* runBuild({
  userId,
  siteId,
  plan,
  saved,
  signal,
}: {
  userId: string;
  siteId: string;
  /** The user's plan, for how many AI edits they have. */
  plan: Plan;
  /** The user's own site, from `getSite`. */
  saved: SavedSite & { build: Build };
  signal: AbortSignal;
}): AsyncGenerator<BuildEvent> {
  let { site, revision, build, past } = saved;
  async function reload() {
    const now = await getSite(userId, siteId);
    if (!now?.build) throw new SiteError("This site is gone.");
    ({ site, revision, past } = now);
    build = now.build;
  }
  // The editor may have missed the last step, when its connection was lost.
  const resumed = async (): Promise<BuildEvent> => ({
    type: "resumed", build, site, revision, past, css: await canvasCss(site, past),
  });
  const { requestId } = build;
  const reservation = isFinished(build)
    ? "busy"
    : await reserveRequest({ id: requestId, userId, siteId, kind: "build" }, AI_EDITS[plan]);
  if (reservation === "limit") {
    yield { type: "limit", plan, used: await usedEdits(userId) };
    return;
  }
  if (reservation === "busy") {
    // The last try may have finished the page just now.
    if (!isFinished(build)) await reload();
    if (isFinished(build)) {
      yield await resumed();
      yield { type: "done", used: await usedEdits(userId) };
    } else {
      yield {
        type: "failed",
        message: "This site is still being built, maybe in another tab. Reload in a minute to see it.",
        isBehind: true,
      };
    }
    return;
  }

  const limit = timeLimit(signal, LIMIT);
  const job = { userId, siteId, requestId, signal: limit.signal };
  const before = { ms: build.activeMs, at: performance.now() };
  let step: Site | undefined;
  // The sketch is only worth having until the brief is there.
  const enough = new AbortController();
  let sketching: ReturnType<typeof askForSketch> | undefined;

  async function save(next: Site, progress: Partial<Build>): Promise<BuildEvent> {
    const activeMs = Math.round(before.ms + performance.now() - before.at);
    const nextBuild = { ...build, ...progress, activeMs };
    const savedAs = await saveBuild(userId, siteId, { revision, site: next, build: nextBuild, step });
    if (savedAs === null) {
      throw new SiteError("This site was changed somewhere else, such as in another tab. Reload to carry on.");
    }
    build = nextBuild;
    site = next;
    revision = savedAs;
    step = undefined;
    return { type: "saved", build, site, revision, css: await canvasCss(site, past) };
  }

  try {
    // Only now can't the last try save any more. It may have since this request came in.
    await reload();
    before.ms = build.activeMs;
    // Hand edits came before this, so Undo has to be able to go back to them.
    step = past.length > 0 ? site : undefined;
    const { template } = build;
    if (build.brief) yield await resumed();
    else if (template) {
      const { output, isFallback } = await askForPlan(job, build.prompt, template);
      const { site: styled, brief } = applyPlan(site, template, output, build.prompt);
      yield await save(styled, { brief, usedFallback: isFallback });
    } else {
      const asked = askForBrief(job, build.prompt);
      sketching = askForSketch({ ...job, signal: enough.signal }, build.prompt);
      const sketch = await Promise.race([asked.then(() => null), sketching.catch(() => null)]);
      // It can fail while the sketch is being sent. That is for the next line to find out.
      asked.catch(() => {});
      if (sketch) yield { type: "sketch", sketch };
      const { output, isFallback } = await asked;
      enough.abort();
      const { site: styled, brief } = applyBrief(site, output);
      yield await save(styled, { brief, usedFallback: isFallback });
    }
    let model = "";
    while (build.brief && !isFinished(build)) {
      const section = { site, prompt: build.prompt, brief: build.brief, index: build.done };
      const next = await (template ? fillSection(job, { ...section, template }) : addSection(job, section));
      model = next.model;
      yield await save(next.site, {
        done: build.done + 1,
        usedFallback: build.usedFallback || next.isFallback,
      });
    }
    await sendServer(userId, "site_generated", {
      site_id: siteId,
      start: template ? "template" : "prompt",
      template: template ?? null,
      model,
      variant: null,
      used_fallback: build.usedFallback ?? false,
      duration_ms: build.activeMs,
    });
    yield { type: "done", used: await usedEdits(userId) };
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
    limit.clear();
    enough.abort();
    await sketching?.catch(() => {});
    if (!isFinished(build)) await finishRequest(userId, requestId, "failed");
    await tracesSent(requestId);
  }
}
