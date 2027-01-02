"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { PromptCard, useSavedPrompt } from "@/components/saved-prompt";
import { reportError } from "@/lib/analytics/client";
import { clearSavedPrompt } from "@/lib/saved-prompt";
import { startBuild } from "./actions";

/** Turns the prompt typed before signing up into a site, and opens it. */
export function NewSite() {
  const prompt = useSavedPrompt();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [tries, setTries] = useState(0);
  const [isLeaving, setLeaving] = useState(false);
  /** The same for each try of one prompt, so that trying again can't make a second site. */
  const last = useRef({ prompt: "", id: "" });

  // Logging in leads here too. Without a prompt, people want the sites they have.
  const hasNone = prompt !== undefined && !prompt && !isLeaving;
  useEffect(() => {
    if (hasNone) router.replace("/dashboard");
  }, [hasNone, router]);

  useEffect(() => {
    if (!prompt) return;
    // React mounts twice in development. Waiting a moment makes one site, not two.
    const timer = setTimeout(async () => {
      if (last.current.prompt !== prompt) last.current = { prompt, id: crypto.randomUUID() };
      try {
        const started = await startBuild(prompt, last.current.id);
        if ("problem" in started) return setProblem(started.problem);
        setLeaving(true);
        clearSavedPrompt(prompt);
        router.replace(`/editor/${started.siteId}`);
      } catch (error) {
        reportError(error);
        setProblem("That didn’t work. Your prompt is still here, so try again in a moment.");
      }
    });
    return () => clearTimeout(timer);
  }, [prompt, router, tries]);

  if (!prompt) {
    return (
      <p role="status" className="text-soft">
        Loading…
      </p>
    );
  }
  return (
    <>
      <h1 className="text-title text-balance">{problem ? "We couldn’t start" : "Opening the editor"}</h1>
      <p role="status" className="text-soft">
        {problem || "Your page gets built there, one section at a time."}
      </p>
      <PromptCard label="Your prompt" prompt={prompt} />
      {problem && (
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              setProblem("");
              setTries(tries + 1);
            }}
          >
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary">
            Write a different prompt
          </ButtonLink>
        </div>
      )}
    </>
  );
}
