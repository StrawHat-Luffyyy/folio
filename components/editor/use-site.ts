import { useRef, useState } from "react";
import { track } from "@/lib/analytics/client";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { MAX_UNDO, type History } from "@/lib/site/autosave";
import { checkSize, restoreSite, type Change } from "@/lib/site/change";
import { SiteError, type Site } from "@/lib/site/types";

export type EditKind = AnalyticsEvents["site_edited"]["kind"];

/** The site being edited. Each change that alters it is one undo step and one event. */
export function useSite(
  siteId: string,
  saved: History,
  onChange: (history: History) => void,
  onRefused: (reason: string) => void,
) {
  const [history, setHistory] = useState(saved);
  // Two changes can come before React renders, such as finishing a text and then pressing Undo.
  const latest = useRef(history);

  function keep(next: History) {
    latest.current = next;
    setHistory(next);
    onChange(next);
  }

  /** Returns the new site, or null if nothing changed. */
  function apply(
    kind: EditKind,
    change: (site: Site) => Change,
    /** Taking an edit back is a step too, but not another edit. */
    by: "hand" | "ai" | "undo" = "hand",
  ): Site | null {
    const { site, past } = latest.current;
    try {
      const next = change(site).site;
      if (JSON.stringify(next) === JSON.stringify(site)) return null;
      checkSize(next);
      keep({ site: next, past: [...past, site].slice(-MAX_UNDO) });
      if (by !== "undo") track("site_edited", { site_id: siteId, method: by, kind });
      return next;
    } catch (error) {
      if (!(error instanceof SiteError)) throw error;
      onRefused(error.message);
      return null;
    }
  }

  function undo() {
    const { past } = latest.current;
    const earlier = past.at(-1);
    if (earlier) keep({ site: restoreSite(earlier).site, past: past.slice(0, -1) });
  }

  /** Shows a page that was changed and saved by the server. */
  function adopt(next: History) {
    latest.current = next;
    setHistory(next);
  }

  return { site: history.site, past: history.past, adopt, canUndo: history.past.length > 0, apply, undo };
}
