"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Paywall } from "@/components/billing/paywall";
import { Button, ButtonLink } from "@/components/button";
import { PromptCard, useSavedStart } from "@/components/saved-prompt";
import { reportError } from "@/lib/analytics/client";
import { noneLeft, type Plan } from "@/lib/billing/plan";
import { clearSavedStart } from "@/lib/saved-prompt";
import { startSite } from "./actions";

/** Turns what was typed and chosen before signing up into a site, and opens it. */
export function NewSite() {
  const start = useSavedStart();
  const { prompt = "", template = null } = start ?? {};
  const router = useRouter();
  const [problem, setProblem] = useState("");
  /** The plan that has no AI edits left, while the paywall says so. */
  const [limit, setLimit] = useState<Plan | null>(null);
  const [tries, setTries] = useState(0);
  const [isLeaving, setLeaving] = useState(false);
  /** The same for each try of one start, so that trying again can't make a second site. */
  const last = useRef({ what: "", id: "" });

  // Logging in leads here too. Without anything to start from, people want the sites they have.
  const hasNone = start === null && !isLeaving;
  useEffect(() => {
    if (hasNone) router.replace("/dashboard");
  }, [hasNone, router]);

  useEffect(() => {
    if (!prompt && !template) return;
    // React mounts twice in development. Waiting a moment makes one site, not two.
    const timer = setTimeout(async () => {
      const what = `${template} ${prompt}`;
      if (last.current.what !== what) last.current = { what, id: crypto.randomUUID() };
      try {
        const started = await startSite(prompt, last.current.id, template);
        if ("problem" in started) return setProblem(started.problem);
        if ("limit" in started) {
          setLimit(started.limit);
          return setProblem(`${noneLeft(started.limit, new Date())} Your prompt is still here.`);
        }
        setLeaving(true);
        clearSavedStart({ prompt, template });
        router.replace(`/editor/${started.siteId}`);
      } catch (error) {
        reportError(error);
        setProblem("That didn’t work. Everything is still here, so try again in a moment.");
      }
    });
    return () => clearTimeout(timer);
  }, [prompt, template, router, tries]);

  if (!start) {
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
        {problem ||
          (prompt ? "Your page gets built there, one section at a time." : "Your copy of the design is there to change by hand.")}
      </p>
      <PromptCard label={prompt ? "Your prompt" : "Your design"} {...start} />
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
            Start with something else
          </ButtonLink>
          <ButtonLink href="/dashboard" variant="secondary">
            Your sites
          </ButtonLink>
        </div>
      )}
      {limit && <Paywall reason="ai_edits" plan={limit} back="new" onClose={() => setLimit(null)} />}
    </>
  );
}
