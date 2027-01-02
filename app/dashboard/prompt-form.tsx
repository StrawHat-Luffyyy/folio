"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { startBuild } from "@/app/new/actions";
import { Button } from "@/components/button";
import { reportError, track } from "@/lib/analytics/client";
import { MAX_PROMPT, tooLong } from "@/lib/saved-prompt";

/** Describes a new site, which the AI then builds in the editor. */
export function PromptForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [problem, setProblem] = useState("");
  const [isStarting, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  /** Trying again with the same words can't make a second site. */
  const last = useRef({ text: "", id: "" });

  function submit() {
    if (isStarting) return;
    const text = prompt.trim();
    if (!text || text.length > MAX_PROMPT) {
      setProblem(text ? tooLong : "Describe your site first. A sentence is enough.");
      box.current?.focus();
      return;
    }
    setProblem("");
    track("prompt_submitted", {
      source: "dashboard",
      used_chip: false,
      template: null,
      prompt_length: text.length,
    });
    if (last.current.text !== text) last.current = { text, id: crypto.randomUUID() };
    start(async () => {
      try {
        const started = await startBuild(text, last.current.id);
        if ("problem" in started) return setProblem(started.problem);
        last.current = { text: "", id: "" };
        router.push(`/editor/${started.siteId}`);
      } catch (error) {
        reportError(error);
        setProblem("That didn’t work. Try again in a moment.");
      }
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="lit mt-10 rounded-card border border-line-strong bg-surface p-4 transition-colors focus-within:border-muted desk:mt-14 desk:p-5"
    >
      <label htmlFor="new-site" className="text-heading">
        Describe a new site
      </label>
      {/* ph-no-capture keeps what people type out of PostHog entirely. */}
      <textarea
        ref={box}
        id="new-site"
        value={prompt}
        onChange={(event) => {
          setPrompt(event.target.value);
          setProblem("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
        aria-invalid={problem !== ""}
        aria-describedby="new-site-problem"
        placeholder="Who it’s for and what it should say, or paste your resume"
        className="ph-no-capture mt-3 block field-sizing-content max-h-72 min-h-20 w-full resize-none bg-transparent text-base leading-normal text-fg outline-none placeholder:text-muted"
      />
      <div className="mt-3 flex items-center justify-between gap-4">
        <p id="new-site-problem" role="alert" className="text-sm">
          {problem}
        </p>
        <Button type="submit" disabled={isStarting} className="disabled:opacity-60">
          {isStarting ? "One moment…" : "Build my site"}
        </Button>
      </div>
    </form>
  );
}
