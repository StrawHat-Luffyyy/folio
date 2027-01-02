import { useEffect, useEffectEvent, useState } from "react";
import { reportError } from "@/lib/analytics/client";
import { noneLeft, type Plan } from "@/lib/billing/plan";
import { buildEvent, isFinished, type Build, type BuildEvent, type Sketch } from "@/lib/site/build";

type Saved = Extract<BuildEvent, { type: "saved" }>;
type Resumed = Extract<BuildEvent, { type: "resumed" }>;

export type BuildState = {
  build: Build;
  /** A first idea of the page, until the brief is there. */
  sketch?: Sketch;
  status: "building" | "failed" | "done";
  /** Why it stopped. */
  message?: string;
  /** The server may have saved more than this page shows, or still does. */
  isBehind?: boolean;
};

/** An edit to a page the server is changing, or has changed already, would be lost. */
export const isLocked = (state: BuildState | null) => state?.status === "building" || state?.isBehind === true;

const lost = "The connection was lost. What was finished is saved. Carry on from there, or reload the page to edit it.";
const running = "This page is still being built, maybe in another tab. Reload in a moment to see it.";

/**
 * Runs the site's build and passes on each step. A new one starts by itself. One that stopped
 * partway waits for Continue, so that reloading doesn't spend AI requests.
 */
export function useBuild(
  siteId: string,
  saved: Build | null,
  isRunning: boolean,
  { prepare, onResumed, onSaved, onEnd, onUsed, onLimit }: {
    /** Saves hand edits first. False if that didn't work. */
    prepare: () => Promise<boolean>;
    /** The saved page, before it carries on. */
    onResumed: (event: Resumed) => void;
    onSaved: (event: Saved, isFirst: boolean) => void;
    /** It finished or stopped. */
    onEnd: () => void;
    /** How many AI edits are used this month. */
    onUsed: (used: number) => void;
    /** There were none left for it. */
    onLimit: (plan: Plan) => void;
  },
) {
  const [state, setState] = useState<BuildState | null>(
    saved && {
      build: saved,
      status: isFinished(saved) ? "done" : saved.brief ? "failed" : "building",
      message: !saved.brief || isFinished(saved) ? undefined : isRunning ? running : "This page isn’t finished yet.",
      isBehind: isRunning && !isFinished(saved),
    },
  );

  const resume = useEffectEvent(onResumed);
  const step = useEffectEvent(onSaved);
  const end = useEffectEvent(onEnd);
  const count = useEffectEvent(onUsed);
  const limit = useEffectEvent(onLimit);
  const getReady = useEffectEvent(prepare);

  const [runs, setRuns] = useState(saved && !saved.brief ? 1 : 0);
  useEffect(() => {
    if (runs === 0) return;
    const stop = new AbortController();
    const fail = (message: string, isBehind?: boolean) => {
      setState((now) => {
        if (!now) return now;
        // The page stays locked from an earlier try, and only reloading it helps.
        const advice = now.isBehind && !isBehind ? " Reload the page to edit what is saved." : "";
        return { ...now, status: "failed", message: message + advice, isBehind: isBehind || now.isBehind };
      });
      end();
    };
    const lose = () => fail(lost, true);

    async function run() {
      if (!(await getReady())) return fail("Your last edits aren’t saved yet, so the build can’t go on.");
      const response = await fetch(`/editor/${siteId}/build`, { method: "POST", signal: stop.signal });
      if (response.status === 401) return fail("You’re logged out. Log in again, then continue.");
      if (!response.ok || !response.body) return fail("The build couldn’t start. Try again in a moment.");

      let isFirst = true;
      for await (const event of readLines(response.body)) {
        if (stop.signal.aborted) return;
        if (event.type === "failed") return fail(event.message, event.isBehind);
        if (event.type === "limit") {
          count(event.used);
          limit(event.plan);
          return fail(noneLeft(event.plan, new Date()));
        }
        if (event.type === "done") {
          count(event.used);
          setState((now) => now && { ...now, status: "done", message: undefined });
          end();
          return;
        }
        if (event.type === "sketch") {
          setState((now) => now && { ...now, sketch: event.sketch });
          continue;
        }
        if (event.type === "resumed") resume(event);
        else {
          step(event, isFirst);
          isFirst = false;
        }
        setState((now) => ({ build: event.build, sketch: now?.sketch, status: "building" }));
      }
      lose();
    }

    // React mounts twice in development. Waiting a moment starts one build, not two.
    const timer = setTimeout(() => {
      run().catch((error) => {
        if (stop.signal.aborted) return;
        // `fetch` and a broken stream throw a TypeError. Anything else is a bug.
        if (!(error instanceof TypeError)) reportError(error);
        lose();
      });
    });
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [siteId, runs]);

  function carryOn() {
    setState((now) => now && { ...now, status: "building", message: undefined });
    setRuns((count) => count + 1);
  }

  return { state, carryOn };
}

async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<BuildEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>).getReader();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + value).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) if (line) yield buildEvent.parse(JSON.parse(line));
  }
}
