import { useEffect, useRef } from "react";
import { reportError, track } from "@/lib/analytics/client";
import { noneLeft, type Plan } from "@/lib/billing/plan";
import { editAnswer, putHtml, targetHtml, targetLabel, type Target } from "@/lib/site/ask";
import type { Autosave } from "@/lib/site/autosave";
import type { Change } from "@/lib/site/change";
import type { Site } from "@/lib/site/types";
import { dropEntry, putEntry, useChatLog, type Entry } from "./chat-log";
import { finishTyping } from "./open-sites";
import type { EditKind } from "./use-site";

/** Asks the AI to change the selected part of the page, and applies what it answers as one edit. */
export function useChat(
  siteId: string,
  { autosave, apply, onStyles, onUsed, onLimit }: {
    autosave: Autosave;
    apply: (kind: EditKind, change: (site: Site) => Change, by: "ai" | "undo") => Site | null;
    /** CSS for the classes the AI used, needed before they are shown. */
    onStyles: (css: string) => void;
    /** How many AI edits are used this month. */
    onUsed: (used: number) => void;
    /** There were none left for it. What was asked stays in the chat, to try again. */
    onLimit: (plan: Plan) => void;
  },
) {
  const log = useChatLog(siteId);
  const isWaiting = log.some(({ status }) => status === "waiting");
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  async function ask(target: Target, request: string) {
    if (isWaiting || running.current) return;
    finishTyping();
    const { site } = autosave.history;
    const about = { id: crypto.randomUUID(), target, label: targetLabel(site, target) ?? "Removed", request };
    const end = (status: "note" | "problem", text: string) => putEntry(siteId, { ...about, status, text });
    if (targetHtml(site, target) === null) return end("problem", "That part is no longer on the page.");

    const stop = new AbortController();
    running.current = stop;
    putEntry(siteId, { ...about, status: "waiting" });
    try {
      // The server works on what is saved, so that has to be this page.
      if (!(await autosave.settle())) {
        return end("problem", "Your last edits aren’t saved yet. Try again when they are.");
      }
      const response = await fetch(`/editor/${siteId}/edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, request }),
        signal: stop.signal,
      });
      if (response.status === 401) return end("problem", "You’re logged out. Log in again, then try again.");
      if (!response.ok) return end("problem", "That didn’t work. Try again in a moment.");
      const answer = editAnswer.parse(await response.json());
      if (answer.status === "changed" || answer.status === "limit") onUsed(answer.used);
      if (stop.signal.aborted) return end("problem", "This stopped when you left the editor.");
      if (answer.status === "note") return end("note", answer.note);
      if (answer.status === "problem") return end("problem", answer.problem);
      if (answer.status === "limit") {
        onLimit(answer.plan);
        return end("problem", noneLeft(answer.plan, new Date()));
      }

      finishTyping();
      const { before, html, changes, model } = answer;
      if (targetHtml(autosave.history.site, target) !== before) {
        return end("problem", "You changed this part in the meantime, so I left it as it is.");
      }
      onStyles(answer.css);
      const next = apply(kindOf(target, before, html), (now) => putHtml(now, target, html), "ai");
      const after = next && targetHtml(next, target);
      if (!after) return end("problem", "The change couldn’t be added to the page.");
      track("ai_edit_applied", { site_id: siteId, scope: target.kind, change_count: changes.length, model });
      putEntry(siteId, { ...about, status: "changed", changes, before, after });
    } catch (error) {
      if (stop.signal.aborted) return end("problem", "This stopped when you left the editor.");
      // `fetch` throws a TypeError without a connection. Anything else is a bug.
      if (!(error instanceof TypeError)) reportError(error);
      end("problem", "The connection was lost. Try again.");
    } finally {
      running.current = null;
    }
  }

  /** Puts back only what this edit changed. Later edits to other parts stay. */
  function undo(entry: Entry) {
    if (entry.status !== "changed") return;
    finishTyping();
    const { target, before, after } = entry;
    if (targetHtml(autosave.history.site, target) !== after) return;
    apply(kindOf(target, before, after), (now) => putHtml(now, target, before), "undo");
  }

  function askAgain(entry: Entry) {
    if (isWaiting) return;
    dropEntry(siteId, entry.id);
    void ask(entry.target, entry.request);
  }

  return { log, isWaiting, ask, askAgain, undo };
}

const wordsOf = (html: string) => html.replace(/<[^>]*>/g, "");

function kindOf({ kind }: Target, before: string, after: string): EditKind {
  if (kind === "section") return "section";
  if (before.startsWith("<img")) return "image";
  return wordsOf(before) === wordsOf(after) ? "style" : "text";
}
