"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ButtonLink } from "@/components/button";
import { PromptCard, useSavedPrompt } from "@/components/saved-prompt";

export function NewSite() {
  const prompt = useSavedPrompt();
  const router = useRouter();

  // Logging in leads here too. Without a prompt, people want the sites they have.
  const hasNone = prompt !== undefined && !prompt;
  useEffect(() => {
    if (hasNone) router.replace("/dashboard");
  }, [hasNone, router]);

  if (!prompt) {
    return (
      <p role="status" className="text-soft">
        Loading…
      </p>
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
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/dashboard">Go to your sites</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Write a different prompt
        </ButtonLink>
      </div>
    </>
  );
}
