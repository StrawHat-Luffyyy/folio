"use client";

import { useSyncExternalStore, ViewTransition } from "react";
import { readSavedPrompt, readSavedTemplate, type Start } from "@/lib/saved-prompt";
import { templateList, type TemplateId } from "@/lib/site/templates/list";
import { Icon } from "./icons";

const neverChanges = () => () => {};

/** What was typed and chosen before signing up. Undefined until the browser has had a chance to look. */
export function useSavedStart(): Start | null | undefined {
  const prompt = useSyncExternalStore(neverChanges, readSavedPrompt, () => undefined);
  const template = useSyncExternalStore(neverChanges, readSavedTemplate, () => undefined);
  if (prompt === undefined || template === undefined) return undefined;
  return prompt || template ? { prompt: prompt ?? "", template } : null;
}

export function PromptCard({
  label,
  prompt,
  template,
  short = false,
}: {
  label: string;
  /** Empty for a template that is used as it is. */
  prompt: string;
  template: TemplateId | null;
  /** Only the first lines, for when the prompt is a reminder. */
  short?: boolean;
}) {
  return (
    // The same name as the landing page's prompt box, which turns into this card.
    <ViewTransition name="prompt" share="carry" default="none">
      {/* ph-no-capture keeps the prompt out of session replay. */}
      <figure className="ph-no-capture lit relative w-full rounded-card border border-line-strong bg-surface p-5">
        <figcaption className="text-[0.8125rem] text-muted">{label}</figcaption>
        {template && (
          <p className="mt-2 flex items-center gap-2">
            <Icon name="layout" className="size-4 text-muted" />
            {templateList[template].name}, {templateList[template].category.toLowerCase()} design
          </p>
        )}
        {prompt && (
          <blockquote
            {...(!short && { tabIndex: 0, "aria-label": "Your prompt" })}
            className={`mt-2 wrap-anywhere whitespace-pre-wrap ${
              short ? "line-clamp-2 desk:line-clamp-5" : "max-h-64 overflow-y-auto"
            }`}
          >
            {prompt}
          </blockquote>
        )}
      </figure>
    </ViewTransition>
  );
}

/** Beside the sign-up form: what was typed on the homepage is still here. */
export function SavedPrompt() {
  const start = useSavedStart();
  return start ? (
    <PromptCard
      label={`Saved in this browser, ready to ${start.prompt ? "build" : "edit"}`}
      {...start}
      short
    />
  ) : null;
}
