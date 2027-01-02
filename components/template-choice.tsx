"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { createContext, use, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import { track } from "@/lib/analytics/client";
import { saveStart, type Start } from "@/lib/saved-prompt";
import { templateList, type TemplateId } from "@/lib/site/templates/list";
import { Icon } from "./icons";

type Choice = {
  chosen: TemplateId | null;
  choose: (id: TemplateId | null) => void;
  /** The prompt box on the same page. Choosing a design leads back to it. */
  box: RefObject<HTMLTextAreaElement | null>;
};
const ChoiceContext = createContext<Choice | null>(null);

/** Around a prompt box and the designs to choose from, so that the one knows about the other. */
export function TemplateChoice({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<TemplateId | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  function choose(id: TemplateId | null) {
    setChosen(id);
    if (!id) return;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "center" });
  }
  return <ChoiceContext value={{ chosen, choose, box }}>{children}</ChoiceContext>;
}

export function useTemplateChoice(): Choice {
  const choice = use(ChoiceContext);
  if (!choice) throw new Error("This needs a TemplateChoice around it.");
  return choice;
}

/** In the prompt box: the design that the words will go in. */
export function ChosenTemplate({ className = "" }: { className?: string }) {
  const { chosen, choose, box } = useTemplateChoice();
  if (!chosen) return null;
  const { name, category } = templateList[chosen];
  return (
    <p
      className={`flex w-fit max-w-full items-center rounded-full border border-line-strong bg-raised pl-3.5 text-[0.8125rem] ${className}`}
    >
      <span className="truncate">
        <span className="text-soft">{category} design: </span>
        {name}
      </span>
      <button
        type="button"
        aria-label={`Remove the ${name} design`}
        onClick={() => {
          choose(null);
          box.current?.focus({ preventScroll: true });
        }}
        className="grid size-11 shrink-0 place-items-center rounded-full text-soft transition-colors hover:text-fg desk:size-9"
      >
        <Icon name="close" className="size-3.5" />
      </button>
    </p>
  );
}

/** Keeps what was written and chosen, and goes on to the build, or to signing up first. False if it can't be kept. */
export function useLeaveToBuild(source: "landing" | "template") {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const [isLeaving, startLeaving] = useTransition();
  function leave(start: Start, usedChip = false): boolean {
    if (!saveStart(start)) return false;
    track("prompt_submitted", {
      source,
      used_chip: usedChip,
      template: start.template,
      prompt_length: start.prompt.length,
    });
    startLeaving(() => router.push(isSignedIn ? "/new" : "/sign-up"));
    return true;
  }
  return { isLeaving, leave };
}
