"use client";

import {
  useEffect,
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
} from "react";
import { Icon } from "@/components/icons";
import { ChosenTemplate, useLeaveToBuild, useTemplateChoice } from "@/components/template-choice";
import { addGithubToPrompt, parseGithubUsername } from "@/lib/github";
import { emptyPrompt, MAX_PROMPT, notSaved, tooLong } from "@/lib/saved-prompt";
import { templateList } from "@/lib/site/templates/list";
import { useReducedMotion } from "./hooks";
import { siteIds, sites, type SiteId } from "./samples";

const chip =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-raised px-3.5 text-[0.8125rem] text-soft transition hover:border-muted hover:text-fg active:scale-[0.96] aria-expanded:border-muted aria-expanded:text-fg desk:min-h-9";

/** Types an example into an element, a few letters at a time. */
function useTyped(text: string, active: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return;
    if (reduced) {
      element.textContent = text;
      return;
    }
    let length = 0;
    element.textContent = "";
    const timer = setInterval(() => {
      length += 2;
      element.textContent = text.slice(0, length);
      if (length >= text.length) clearInterval(timer);
    }, 36);
    return () => clearInterval(timer);
  }, [text, active, reduced]);
  return ref;
}

export function PromptBox({
  example,
  holdMs,
  onExample,
  onDescribe,
}: {
  /** The sample on show, whose prompt is typed out while the box is empty. */
  example: SiteId;
  /** How long it stays before the next one, or nothing while it isn't moving on. */
  holdMs?: number;
  onExample: (id: SiteId) => void;
  onDescribe: (text: string) => void;
}) {
  const { isLeaving, leave } = useLeaveToBuild("landing");
  const { chosen, box: promptRef } = useTemplateChoice();
  const [prompt, setPrompt] = useState("");
  const [usedChip, setUsedChip] = useState(false);
  const [problem, setPromptError] = useState("");
  const [githubOpen, setGithubOpen] = useState(false);
  const [github, setGithub] = useState("");
  const [githubError, setGithubError] = useState("");
  const githubRef = useRef<HTMLInputElement>(null);
  const githubButtonRef = useRef<HTMLButtonElement>(null);
  const [focused, setFocused] = useState(false);
  const reduced = useReducedMotion();
  const showingExample = !prompt && !focused && !chosen;
  /** A design without words is copied as it is. */
  const isCopy = chosen !== null && !prompt.trim();
  // Choosing a design is enough to go on.
  const promptError = isCopy && problem === emptyPrompt ? "" : problem;
  const typedRef = useTyped(sites[example].prompt, showingExample);

  function changePrompt(value: string) {
    setPrompt(value);
    setPromptError("");
    // Starting over from an empty box is no longer the example.
    if (!value.trim()) setUsedChip(false);
  }

  function fillExample(id: SiteId) {
    changePrompt(sites[id].prompt);
    setUsedChip(true);
    onExample(id);
    const box = promptRef.current;
    box?.focus();
    // The text is already in the box. This only wipes it into view.
    if (!reduced) {
      box?.animate(
        [
          { clipPath: "inset(0 0 100% 0)", transform: "translateY(0.5rem)" },
          { clipPath: "inset(0 0 0 0)", transform: "none" },
        ],
        { duration: 550, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }
  }

  function closeGithub() {
    setGithubOpen(false);
    setGithubError("");
  }

  function addGithub() {
    const username = parseGithubUsername(github);
    if (!username) {
      setGithubError("Enter a GitHub username or a github.com address.");
      githubRef.current?.focus();
      return;
    }
    changePrompt(addGithubToPrompt(prompt, username));
    setGithub("");
    closeGithub();
    promptRef.current?.focus();
  }

  function submit() {
    if (isLeaving) return;
    const text = prompt.trim();
    if (!text && !chosen) {
      setPromptError(emptyPrompt);
      promptRef.current?.focus();
      return;
    }
    if (text.length > MAX_PROMPT) {
      setPromptError(tooLong);
      promptRef.current?.focus();
      return;
    }
    setPromptError(leave({ prompt: text, template: chosen }, usedChip) ? "" : notSaved);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mt-7"
    >
      <ViewTransition name="prompt" share="carry" default="none">
        <div className="composer p-3 sm:p-4" data-leaving={isLeaving}>
          <ChosenTemplate className="mb-3" />
          <div className="relative">
            {showingExample && (
              <p
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden px-1 text-base leading-normal text-muted"
              >
                <span ref={typedRef} />
                <span className="caret" />
              </p>
            )}
          {/* ph-no-capture keeps what people type out of PostHog entirely. */}
          <textarea
            ref={promptRef}
            value={prompt}
            onChange={(event) => {
              changePrompt(event.target.value);
              onDescribe(event.target.value);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                submit();
              }
            }}
            aria-label="Describe your site"
            aria-invalid={promptError !== ""}
            aria-describedby="prompt-error"
            placeholder={chosen ? templateList[chosen].prompt : "Describe your site, or paste your resume"}
            className={`ph-no-capture block field-sizing-content max-h-72 min-h-32 w-full resize-none bg-transparent px-1 text-base leading-normal text-fg outline-none sm:min-h-24 ${
              showingExample ? "placeholder:text-transparent" : "placeholder:text-muted"
            }`}
          />
          </div>

          {githubOpen && (
            <div id="github-field" className="mt-3 border-t border-line pt-3">
              <label htmlFor="github" className="block px-1 text-[0.8125rem] text-soft">
                Your GitHub address. We add it as a link on your site.
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  ref={githubRef}
                  id="github"
                  type="text"
                  inputMode="url"
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={github}
                  onChange={(event) => {
                    setGithub(event.target.value);
                    setGithubError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addGithub();
                    } else if (event.key === "Escape") {
                      closeGithub();
                      githubButtonRef.current?.focus();
                    }
                  }}
                  aria-invalid={githubError !== ""}
                  aria-describedby="github-error"
                  placeholder="github.com/username"
                  className="ph-no-capture min-h-11 min-w-0 flex-1 rounded-control border border-line bg-bg px-3 text-base text-fg placeholder:text-muted focus-visible:outline-offset-0"
                />
                <button type="button" onClick={addGithub} className={chip}>
                  Add
                </button>
              </div>
              <p id="github-error" role="alert" className="px-1 text-[0.8125rem] text-fg not-empty:mt-2">
                {githubError}
              </p>
            </div>
          )}

          <div className="mt-3 flex items-end gap-2">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <button
                ref={githubButtonRef}
                type="button"
                aria-expanded={githubOpen}
                aria-controls={githubOpen ? "github-field" : undefined}
                onClick={() => (githubOpen ? closeGithub() : setGithubOpen(true))}
                className={chip}
              >
                <Icon name="github" className="size-3.5" />
                Add GitHub
              </button>
              <span aria-hidden="true" className="mx-0.5 h-4.5 w-px bg-line max-sm:hidden" />
              {siteIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => fillExample(id)}
                  className={`${chip} relative overflow-hidden ${id === example ? "border-line-strong text-fg" : ""}`}
                >
                  <span className="sr-only">Use example: </span>
                  {sites[id].label}
                  {id === example && holdMs && !prompt && (
                    <span
                      aria-hidden="true"
                      className="chip-progress absolute inset-x-0 bottom-0 h-px bg-fg"
                      style={{ "--hold": `${holdMs}ms` } as CSSProperties}
                    />
                  )}
                </button>
              ))}
            </div>
            <button
              type="submit"
              aria-label={isCopy ? "Use the design as it is" : "Build my site"}
              aria-disabled={isLeaving}
              className="group flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-solid px-3 text-sm font-medium text-on-solid transition hover:bg-solid-hover active:scale-[0.94] aria-disabled:opacity-60"
            >
              {/* Opens up once there is something to build. */}
              <span
                aria-hidden="true"
                className={`grid transition-[grid-template-columns,opacity] duration-500 ease-settle max-sm:hidden ${
                  prompt.trim() || isCopy ? "grid-cols-[1fr]" : "grid-cols-[0fr] opacity-0"
                }`}
              >
                <span className="overflow-hidden whitespace-nowrap">
                  <span className="pr-2 pl-1.5">{isLeaving ? "One moment" : isCopy ? "Use as it is" : "Build"}</span>
                </span>
              </span>
              <span className="relative block size-4.5 overflow-hidden">
                <Icon
                  name="send"
                  className="absolute inset-0 size-4.5 transition-transform duration-500 ease-settle group-hover:-translate-y-full"
                />
                <Icon
                  name="send"
                  className="absolute inset-0 size-4.5 translate-y-full transition-transform duration-500 ease-settle group-hover:translate-y-0"
                />
              </span>
            </button>
          </div>
        </div>
      </ViewTransition>
      <p id="prompt-error" role="alert" className="px-1 text-sm text-fg not-empty:mt-3">
        {promptError}
      </p>
    </form>
  );
}
