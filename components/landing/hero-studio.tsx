"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useOnScreen, useReducedMotion } from "./hooks";
import { PromptBox } from "./prompt-box";
import { guessSite, siteIds, sites, type SiteId } from "./samples";
import { Sheet, type Phase } from "./sheet";

const holdMs = 7000;

/**
 * The prompt box and the sheet next to it. The sheet builds the site that the box
 * describes: each example in turn until someone takes over, then theirs.
 */
export function HeroStudio({ children }: { children: ReactNode }) {
  const [siteId, setSiteId] = useState<SiteId>("portfolio");
  const [nextId, setNextId] = useState<SiteId>("landing");
  const [phase, setPhase] = useState<Phase>("apart");
  const [playing, setPlaying] = useState(true);
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(stageRef);

  const touring = playing && !reduced;
  const shownPhase: Phase = reduced ? "page" : phase;

  useEffect(() => {
    if (!onScreen) return;
    function later(ms: number, then: () => void) {
      const timer = setTimeout(then, reduced ? 0 : ms);
      return () => clearTimeout(timer);
    }
    if (phase === "apart") return later(1000, () => setPhase("wire"));
    if (phase === "wire") return later(1100, () => setPhase("page"));
    if (phase === "gone") {
      return later(600, () => {
        setSiteId(nextId);
        setNextId(siteIds[(siteIds.indexOf(nextId) + 1) % siteIds.length]);
        setPhase("apart");
      });
    }
    if (phase === "page" && touring) return later(holdMs, () => setPhase("gone"));
  }, [phase, touring, onScreen, reduced, nextId]);

  /** Someone chose or described a site, so the tour stops on the closest sample. */
  function show(id: SiteId | null) {
    setPlaying(false);
    const heading = phase === "gone" ? nextId : siteId;
    if (!id || id === heading) return;
    setNextId(id);
    setPhase("gone");
  }

  const site = sites[siteId];

  return (
    <div className="relative mt-7 grid gap-14 desk:mt-9 desk:grid-cols-12 desk:gap-0">
      <div className="relative z-2 desk:col-span-6 desk:max-w-[35.5rem] desk:pb-14">
        {children}
        <PromptBox
          example={siteId}
          holdMs={touring && phase === "page" ? holdMs : undefined}
          onExample={show}
          onDescribe={(text) => show(guessSite(text))}
        />
      </div>

      <div
        ref={stageRef}
        className="relative desk:absolute desk:-top-2 desk:right-0 desk:w-[49%] min-[88rem]:-right-[4%] min-[88rem]:w-[57%]"
      >
        <p className="sr-only">Sample site: {site.description}.</p>
        <div className="stage sheet-box" data-still={!touring || !onScreen}>
          <div className="stage-drift">
            <Sheet key={siteId} site={site} phase={shownPhase} floor />
          </div>
        </div>
      </div>
    </div>
  );
}
