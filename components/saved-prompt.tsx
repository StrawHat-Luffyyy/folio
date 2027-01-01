"use client";

import { useSyncExternalStore, ViewTransition } from "react";
import { readSavedPrompt } from "@/lib/saved-prompt";

const neverChanges = () => () => {};

/** The prompt typed before signing up. Undefined until the browser has had a chance to look. */
export function useSavedPrompt(): string | null | undefined {
  return useSyncExternalStore(neverChanges, readSavedPrompt, () => undefined);
}

export function PromptCard({
  label,
  prompt,
  short = false,
}: {
  label: string;
  prompt: string;
  /** Only the first lines, for when the prompt is a reminder. */
  short?: boolean;
}) {
  return (
    // The same name as the landing page's prompt box, which turns into this card.
    <ViewTransition name="prompt" share="carry" default="none">
      {/* ph-no-capture keeps the prompt out of session replay. */}
      <figure className="ph-no-capture lit relative w-full rounded-card border border-line-strong bg-surface p-5">
        <figcaption className="text-[0.8125rem] text-muted">{label}</figcaption>
        <blockquote
          {...(!short && { tabIndex: 0, "aria-label": "Your prompt" })}
          className={`mt-2 wrap-anywhere whitespace-pre-wrap ${
            short ? "line-clamp-2 desk:line-clamp-5" : "max-h-64 overflow-y-auto"
          }`}
        >
          {prompt}
        </blockquote>
      </figure>
    </ViewTransition>
  );
}

/** Beside the sign-up form: what was typed on the homepage is still here. */
export function SavedPrompt() {
  const prompt = useSavedPrompt();
  return prompt ? (
    <PromptCard label="Saved in this browser, ready to build" prompt={prompt} short />
  ) : null;
}
