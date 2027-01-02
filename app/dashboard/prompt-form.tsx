"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { startSite } from "@/app/new/actions";
import { Paywall } from "@/components/billing/paywall";
import { Button } from "@/components/button";
import { ChosenTemplate, useTemplateChoice } from "@/components/template-choice";
import { reportError, track } from "@/lib/analytics/client";
import type { Plan } from "@/lib/billing/plan";
import { emptyPrompt, MAX_PROMPT, tooLong } from "@/lib/saved-prompt";
import { templateList } from "@/lib/site/templates/list";

/** Describes a new site, which the AI then builds in the editor, or takes a design as it is. */
export function PromptForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [lastProblem, setProblem] = useState("");
  /** The plan that has no AI edits left, while the paywall says so. */
  const [limit, setLimit] = useState<Plan | null>(null);
  const [isStarting, start] = useTransition();
  const { chosen, box } = useTemplateChoice();
  /** A design without words is copied as it is. */
  const isCopy = chosen !== null && !prompt.trim();
  // Choosing a design is enough to go on.
  const problem = isCopy && lastProblem === emptyPrompt ? "" : lastProblem;
  /** Trying again with the same words and design can't make a second site. */
  const last = useRef({ what: "", id: "" });

  function submit() {
    if (isStarting) return;
    const text = prompt.trim();
    if ((!text && !chosen) || text.length > MAX_PROMPT) {
      setProblem(text ? tooLong : emptyPrompt);
      box.current?.focus();
      return;
    }
    setProblem("");
    track("prompt_submitted", {
      source: "dashboard",
      used_chip: false,
      template: chosen,
      prompt_length: text.length,
    });
    const what = `${chosen} ${text}`;
    if (last.current.what !== what) last.current = { what, id: crypto.randomUUID() };
    start(async () => {
      try {
        const started = await startSite(text, last.current.id, chosen);
        if ("problem" in started) return setProblem(started.problem);
        // What they typed stays.
        if ("limit" in started) return setLimit(started.limit);
        last.current = { what: "", id: "" };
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
      <ChosenTemplate className="mt-3" />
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
        placeholder={
          chosen ? templateList[chosen].prompt : "Who it’s for and what it should say, or paste your resume"
        }
        className="ph-no-capture mt-3 block field-sizing-content max-h-72 min-h-20 w-full resize-none bg-transparent text-base leading-normal text-fg outline-none placeholder:text-muted"
      />
      <div className="mt-3 flex items-center justify-between gap-4">
        <p id="new-site-problem" role="alert" className="text-sm">
          {problem}
        </p>
        <Button type="submit" disabled={isStarting} className="disabled:opacity-60">
          {isStarting ? "One moment…" : isCopy ? "Use it as it is" : "Build my site"}
        </Button>
      </div>
      {limit && <Paywall reason="ai_edits" plan={limit} onClose={() => setLimit(null)} />}
    </form>
  );
}
