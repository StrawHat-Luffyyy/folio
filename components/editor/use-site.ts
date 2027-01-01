import { useRef, useState } from "react";
import { track } from "@/lib/analytics/client";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { restoreSite, type Change } from "@/lib/site/change";
import { SiteError, type Site } from "@/lib/site/types";

export type EditKind = AnalyticsEvents["site_edited"]["kind"];

/** As many as the saved versions of a site will go back. */
const MAX_UNDO = 20;

type History = { site: Site; past: Site[] };

/** The site being edited. Each change that alters it is one undo step and one event. */
export function useSite(siteId: string, initial: Site, onRefused: (reason: string) => void) {
  const [history, setHistory] = useState<History>({ site: initial, past: [] });
  // Two changes can come before React renders, such as finishing a text and then pressing Undo.
  const latest = useRef(history);

  const keep = (next: History) => setHistory((latest.current = next));

  /** Returns the new site, or null if nothing changed. */
  function apply(kind: EditKind, change: (site: Site) => Change): Site | null {
    const { site, past } = latest.current;
    try {
      const next = change(site).site;
      if (JSON.stringify(next) === JSON.stringify(site)) return null;
      keep({ site: next, past: [...past, site].slice(-MAX_UNDO) });
      track("site_edited", { site_id: siteId, method: "hand", kind });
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

  return { site: history.site, canUndo: history.past.length > 0, apply, undo };
}
