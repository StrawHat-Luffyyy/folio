import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { Icon } from "@/components/icons";
import { editState, MAX_REQUEST, targetHtml, targetLabel, type Target } from "@/lib/site/ask";
import type { Site } from "@/lib/site/types";
import type { Selected } from "./canvas-dom";
import type { Entry } from "./chat-log";
import { IconButton } from "./icon-button";
import { isLocked, type BuildState } from "./use-build";
import type { useChat } from "./use-chat";

const ideas = {
  section: ["Try another layout", "Make it bolder", "Make it simpler"],
  text: ["Make it shorter", "Make it bigger", "Say it more plainly"],
  image: ["Make it wider", "Make it smaller", "Round the corners"],
};

/** The line that says how far a build is, also shown where the chat isn't open. */
export function buildWords({ build, status, sketch }: BuildState): string {
  const { brief, done } = build;
  if (status === "done") return "Your first draft is ready.";
  if (status === "failed") return "The build stopped.";
  if (!brief) return sketch ? "Here’s a first sketch. Working out the real design…" : "Reading your request…";
  const next = brief.sections[done];
  return next ? `Writing ${next.name}, ${done + 1} of ${brief.sections.length}…` : "Finishing…";
}

/** What was asked and what the AI did. The words in it are the user's own, so PostHog gets none. */
export function ChatPanel({
  building,
  onContinue,
  chat,
  site,
  past,
  selected,
  onClear,
}: {
  building: BuildState | null;
  onContinue: () => void;
  chat: ReturnType<typeof useChat>;
  site: Site;
  past: Site[];
  selected: Selected | null;
  onClear: () => void;
}) {
  const log = useRef<HTMLDivElement>(null);
  // With something selected the composer is taller and would cover the last answer.
  const hasSelection = selected !== null;
  const steps = building && `${building.status} ${building.build.done} ${building.build.brief !== null}`;
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [steps, chat.log, hasSelection]);
  const states = useMemo(
    () => chat.log.map((entry) => (entry.status === "changed" ? editState({ site, past }, entry) : null)),
    [chat.log, site, past],
  );

  return (
    <div className="ph-no-capture flex min-h-0 flex-1 flex-col">
      <div ref={log} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 text-sm [scrollbar-width:thin]">
        {building ? (
          <BuildLog state={building} isWaiting={chat.isWaiting} onContinue={onContinue} />
        ) : (
          chat.log.length === 0 && <p className="text-soft">Click anything on the page, then say what to change.</p>
        )}
        <ol role="log" aria-label="Changes you asked for" className="contents">
          {chat.log.map((entry, i) => (
            <li key={entry.id} className="grid grid-cols-1 gap-3">
              <Asked>
                <span className="block truncate text-xs text-muted">{entry.label}</span>
                {entry.request}
              </Asked>
              <Answer
                entry={entry}
                state={states[i]}
                isBusy={chat.isWaiting || isLocked(building)}
                onUndo={() => chat.undo(entry)}
                onAgain={() => chat.askAgain(entry)}
              />
            </li>
          ))}
        </ol>
      </div>
      {!isLocked(building) && (
        <Composer site={site} selected={selected} isWaiting={chat.isWaiting} onAsk={chat.ask} onClear={onClear} />
      )}
    </div>
  );
}

/** What someone asked for. */
export const Asked = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[92%] self-end justify-self-end rounded-card rounded-br-[0.25rem] bg-raised px-3.5 py-2.5 wrap-anywhere whitespace-pre-wrap">
    {children}
  </p>
);

/** What came of a request. */
function Answer({
  entry,
  state,
  isBusy,
  onUndo,
  onAgain,
}: {
  entry: Entry;
  state: ReturnType<typeof editState> | null;
  isBusy: boolean;
  onUndo: () => void;
  onAgain: () => void;
}) {
  if (entry.status === "waiting") return <p className="animate-pulse text-soft">Working on it…</p>;
  if (entry.status === "note") return <p className="wrap-anywhere text-soft">{entry.text}</p>;
  if (entry.status === "problem") {
    return (
      <div className="grid justify-items-start gap-3">
        <p>{entry.text}</p>
        <Button variant="secondary" disabled={isBusy} className="disabled:opacity-35 desk:min-h-9" onClick={onAgain}>
          Try again
        </Button>
      </div>
    );
  }
  const { changes } = entry;
  return (
    <div className="settle-step lit rounded-card border border-line bg-raised">
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line py-1 pr-1.5 pl-4">
        <h3 className="font-medium">
          {state === "undone" ? "Undone" : `${changes.length} ${changes.length === 1 ? "change" : "changes"}`}
        </h3>
        {state === "applied" && (
          <IconButton icon="undo" label="Undo this change" off={isBusy} onClick={onUndo}>
            Undo
          </IconButton>
        )}
      </div>
      <ul className={`grid gap-1.5 px-4 py-3 wrap-anywhere ${state === "undone" ? "text-muted line-through" : "text-soft"}`}>
        {changes.map((change, i) => (
          <li key={i}>{change}</li>
        ))}
      </ul>
    </div>
  );
}

const noTarget = "First click the part of the page you want to change.";

function Composer({
  site,
  selected,
  isWaiting,
  onAsk,
  onClear,
}: {
  site: Site;
  selected: Selected | null;
  isWaiting: boolean;
  onAsk: (target: Target, request: string) => void;
  onClear: () => void;
}) {
  const [text, setText] = useState("");
  const [lastProblem, setProblem] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const label = selected && targetLabel(site, selected);
  // Undo can take the selected part off the page.
  const target = label !== null && selected ? { kind: selected.kind, id: selected.id } : null;
  const problem = target && lastProblem === noTarget ? "" : lastProblem;
  const isImage = target?.kind === "element" && targetHtml(site, target)?.startsWith("<img");
  const chips = !target ? [] : ideas[target.kind === "section" ? "section" : isImage ? "image" : "text"];

  function send() {
    const request = text.trim();
    if (isWaiting) return;
    if (!target || !request || request.length > MAX_REQUEST) {
      setProblem(
        !target
          ? noTarget
          : request
            ? `That’s too long. Keep it under ${MAX_REQUEST.toLocaleString("en")} characters.`
            : "Say what to change.",
      );
      box.current?.focus();
      return;
    }
    setText("");
    onAsk(target, request);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="grid grid-cols-1 gap-2.5 border-t border-line p-3 text-sm"
    >
      <div className="flex min-h-8 items-center gap-2 px-1 text-soft">
        {target ? (
          <>
            <p className="min-w-0 flex-1 truncate">
              Changing <span className="text-fg">{label}</span>
            </p>
            <IconButton label="Clear the selection" onClick={onClear} className="-my-1.5">
              Clear
            </IconButton>
          </>
        ) : (
          <p>Click a part of the page to change just that.</p>
        )}
      </div>
      {target && (
        <div className="flex gap-1.5 [scrollbar-width:none] max-desk:overflow-x-auto desk:flex-wrap">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isWaiting}
              onClick={() => onAsk(target, chip)}
              className="min-h-11 shrink-0 rounded-full border border-line-strong px-3 text-soft transition-colors hover:border-muted hover:text-fg disabled:opacity-35 desk:min-h-8"
            >
              {chip}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2 rounded-control border border-line-strong bg-bg p-1.5 pl-3 transition-colors focus-within:border-muted">
        <textarea
          ref={box}
          rows={1}
          aria-label="Ask for a change"
          aria-invalid={problem !== ""}
          aria-describedby={`${id}-problem`}
          placeholder="Ask for a change"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setProblem("");
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
          className="field-sizing-content max-h-36 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base leading-normal outline-none placeholder:text-muted desk:min-h-8 desk:py-1.5 desk:text-sm"
        />
        <IconButton type="submit" icon="send" label="Send" off={isWaiting} className="text-fg" />
      </div>
      <p id={`${id}-problem`} role="alert" className="px-1 empty:hidden">
        {problem}
      </p>
    </form>
  );
}

/** A chat edit that is on its way has to land before the server writes again, so Continue waits for it. */
function BuildLog({ state, isWaiting, onContinue }: { state: BuildState; isWaiting: boolean; onContinue: () => void }) {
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
        {status === "done" && <p className="text-soft">Click anything on the page, then say what to change. Nothing is live yet.</p>}
      </div>
      {status === "failed" && (
        <Button className="self-start disabled:opacity-35" disabled={isWaiting} onClick={onContinue}>
          {brief ? "Continue" : "Try again"}
        </Button>
      )}
    </>
  );
}
