"use client";

import { useSyncExternalStore } from "react";
import { readSavedPrompt } from "@/lib/saved-prompt";

const neverChanges = () => () => {};

/** The prompt typed before signing up. Undefined until the browser has had a chance to look. */
export function useSavedPrompt(): string | null | undefined {
  return useSyncExternalStore(neverChanges, readSavedPrompt, () => undefined);
}

export function PromptCard({ label, prompt }: { label: string; prompt: string }) {
  return (
    // ph-no-capture keeps the prompt out of session replay.
    <figure className="ph-no-capture w-full rounded-card border border-line bg-surface p-5">
      <figcaption className="text-[0.8125rem] text-muted">{label}</figcaption>
      <blockquote
        tabIndex={0}
        aria-label="Your prompt"
        className="mt-2 max-h-64 overflow-y-auto wrap-anywhere whitespace-pre-wrap"
      >
        {prompt}
      </blockquote>
    </figure>
  );
}

/** Above the sign-up form: what was typed on the homepage is still here. */
export function SavedPrompt() {
  const prompt = useSavedPrompt();
  return prompt ? (
    <PromptCard label="Your prompt is saved in this browser" prompt={prompt} />
  ) : null;
}
