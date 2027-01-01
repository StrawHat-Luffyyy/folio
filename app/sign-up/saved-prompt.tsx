"use client";

import { useSyncExternalStore } from "react";
import { readSavedPrompt } from "@/lib/saved-prompt";

const neverChanges = () => () => {};

export function SavedPrompt() {
  // Undefined until the browser has had a chance to look.
  const prompt = useSyncExternalStore(
    neverChanges,
    readSavedPrompt,
    () => undefined,
  );

  if (prompt === undefined) return null;
  if (!prompt) {
    return (
      <p className="text-soft">
        Accounts aren’t open yet. Describe your site on the homepage and we’ll
        keep your prompt in this browser until they are.
      </p>
    );
  }
  return (
    <>
      <p className="text-soft">
        Accounts aren’t open yet. Your prompt is saved in this browser, ready
        for when they are.
      </p>
      {/* ph-no-capture keeps the prompt out of session replay. */}
      <figure className="ph-no-capture w-full rounded-card border border-line bg-surface p-5">
        <figcaption className="text-[0.8125rem] text-muted">Your prompt</figcaption>
        <blockquote
          tabIndex={0}
          aria-label="Your prompt"
          className="mt-2 max-h-64 overflow-y-auto wrap-anywhere whitespace-pre-wrap"
        >
          {prompt}
        </blockquote>
      </figure>
    </>
  );
}
