"use client";

import { ButtonLink } from "@/components/button";
import { PromptCard, useSavedPrompt } from "@/components/saved-prompt";

export function NewSite() {
  const prompt = useSavedPrompt();

  if (prompt === undefined) return null;
  if (!prompt) {
    return (
      <>
        <h1 className="text-title text-balance">What should we build?</h1>
        <p className="text-soft">
          Describe your site on the homepage, and your prompt will be waiting here.
        </p>
        <ButtonLink href="/">Describe your site</ButtonLink>
      </>
    );
  }
  return (
    <>
      <h1 className="text-title text-balance">Your site is coming</h1>
      <p className="text-soft">
        Your account is ready and we have your prompt. Building isn’t open yet, so we’re
        keeping it in this browser until it is.
      </p>
      <PromptCard label="Your prompt" prompt={prompt} />
      <ButtonLink href="/" variant="secondary">
        Write a different prompt
      </ButtonLink>
    </>
  );
}
