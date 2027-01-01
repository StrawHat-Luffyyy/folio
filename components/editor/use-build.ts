import { useEffect, useEffectEvent, useState } from "react";
import { reportError } from "@/lib/analytics/client";
import { isFinished, type Build, type BuildEvent } from "@/lib/site/build";

type Saved = Extract<BuildEvent, { type: "saved" }>;

export type BuildState = {
  build: Build;
  status: "building" | "failed" | "done";
  /** Why it stopped. */
  message?: string;
};

const lost = "The connection was lost. What was finished is saved.";

/**
 * Runs the site's build and passes on each step. A new one starts by itself. One that stopped
 * partway waits for Continue, so that reloading doesn't spend AI requests.
 */
export function useBuild(
  siteId: string,
  saved: Build | null,
  { prepare, onSaved, onEnd }: {
    /** Saves hand edits first. False if that didn't work. */
    prepare: () => Promise<boolean>;
    onSaved: (event: Saved, isFirst: boolean) => void;
    /** It finished or stopped. */
    onEnd: () => void;
  },
) {
  const [state, setState] = useState<BuildState | null>(
    saved && {
      build: saved,
      status: isFinished(saved) ? "done" : saved.brief ? "failed" : "building",
      message: saved.brief && !isFinished(saved) ? "This page isn’t finished yet." : undefined,
    },
  );

  const step = useEffectEvent(onSaved);
  const end = useEffectEvent(onEnd);
  const getReady = useEffectEvent(prepare);

  const [runs, setRuns] = useState(saved && !saved.brief ? 1 : 0);
  useEffect(() => {
    if (runs === 0) return;
    const stop = new AbortController();
    const fail = (message: string) => {
      setState((now) => now && { ...now, status: "failed", message });
      end();
    };

    async function run() {
      if (!(await getReady())) return fail("Your last edits aren’t saved yet, so the build can’t go on.");
      const response = await fetch(`/editor/${siteId}/build`, { method: "POST", signal: stop.signal });
      if (response.status === 401) return fail("You’re logged out. Log in again, then continue.");
      if (!response.ok || !response.body) return fail("The build couldn’t start. Try again in a moment.");

      let isFirst = true;
      for await (const event of readLines(response.body)) {
        if (stop.signal.aborted) return;
        if (event.type === "failed") return fail(event.message);
        if (event.type === "done") {
          setState((now) => now && { ...now, status: "done", message: undefined });
          end();
          return;
        }
        step(event, isFirst);
        isFirst = false;
        setState({ build: event.build, status: "building" });
      }
      fail(lost);
    }

    // React mounts twice in development. Waiting a moment starts one build, not two.
    const timer = setTimeout(() => {
      run().catch((error) => {
        if (stop.signal.aborted) return;
        // `fetch` and a broken stream throw a TypeError. Anything else is a bug.
        if (!(error instanceof TypeError)) reportError(error);
        fail(lost);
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
    for (const line of lines) if (line) yield JSON.parse(line) as BuildEvent;
  }
}
