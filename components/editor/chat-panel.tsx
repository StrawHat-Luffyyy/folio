import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/button";
import { Icon } from "@/components/icons";
import type { BuildState } from "./use-build";

/** The line that says how far a build is, also shown where the chat isn't open. */
export function buildWords({ build, status }: BuildState): string {
  const { brief, done } = build;
  if (status === "done") return "Your first draft is ready.";
  if (status === "failed") return "The build stopped.";
  if (!brief) return "Reading your request and writing a design brief…";
  const next = brief.sections[done];
  return next ? `Writing ${next.name}, ${done + 1} of ${brief.sections.length}…` : "Finishing…";
}

/** What was asked and what the AI did. The words in it are the user's own, so PostHog gets none. */
export function ChatPanel({ building, onContinue }: { building: BuildState | null; onContinue: () => void }) {
  const log = useRef<HTMLDivElement>(null);
  const steps = building && `${building.status} ${building.build.done} ${building.build.brief !== null}`;
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [steps]);

  return (
    <div className="ph-no-capture flex min-h-0 flex-1 flex-col">
      <div ref={log} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 text-sm">
        {building ? (
          <BuildLog state={building} onContinue={onContinue} />
        ) : (
          <p className="text-soft">Click anything on the page to change it.</p>
        )}
      </div>
    </div>
  );
}

/** What someone asked for. */
export const Asked = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[92%] self-end rounded-card rounded-br-[0.25rem] bg-raised px-3.5 py-2.5 wrap-anywhere whitespace-pre-wrap">
    {children}
  </p>
);

function BuildLog({ state, onContinue }: { state: BuildState; onContinue: () => void }) {
  const { build, status, message } = state;
  const { brief, prompt, done } = build;
  return (
    <>
      <Asked>
        <span className="line-clamp-6">{prompt}</span>
      </Asked>
      {brief && (
        <section aria-label="Design brief" className="settle-step lit shrink-0 rounded-card border border-line bg-raised">
          <div className="grid gap-3 p-4">
            <h3 className="font-medium">Design brief</h3>
            <p className="text-soft">{brief.direction}</p>
            <p className="text-soft">
              <span className="text-fg">For </span>
              {brief.audience}
            </p>
          </div>
          <ol className="border-t border-line py-2">
            {brief.sections.map(({ id, name }, i) => {
              const isNext = i === done && status === "building";
              return (
                <li
                  key={id}
                  aria-current={isNext ? "step" : undefined}
                  className={`flex items-center gap-2.5 px-4 py-1.5 transition-colors duration-500 ${i < done || isNext ? "text-fg" : "text-muted"}`}
                >
                  <span aria-hidden="true" className="grid size-4 place-items-center">
                    {i < done ? (
                      <Icon name="check" className="settle-step size-4" />
                    ) : (
                      <span className={`size-1.5 rounded-full ${isNext ? "animate-pulse bg-fg" : "bg-line-strong"}`} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="sr-only">{i < done ? "done" : isNext ? "being written" : "waiting"}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <div role="status" className="grid justify-items-start gap-3">
        <p className={status === "building" ? "animate-pulse text-soft" : ""}>{message ?? buildWords(state)}</p>
        {status === "done" && <p className="text-soft">Click anything on the page to change it. Nothing is live yet.</p>}
      </div>
      {status === "failed" && (
        <Button className="self-start" onClick={onContinue}>
          {brief ? "Continue" : "Try again"}
        </Button>
      )}
    </>
  );
}
