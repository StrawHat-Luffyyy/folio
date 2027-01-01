"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { sites } from "./samples";
import { Sheet } from "./sheet";

/** The example prompt in phrases, with the parts of the page each one turns into. */
const phrases: { text: string; pieces: string[]; title: string; note: string }[] = [
  {
    text: "Portfolio for a frontend engineer,",
    pieces: ["Menu", "Name"],
    title: "Who you are",
    note: "The page opens with your name, set as large as it deserves.",
  },
  {
    text: "5 years,",
    pieces: ["Introduction"],
    title: "What you’ve done",
    note: "Your experience becomes a short introduction, written for the people who’ll read it.",
  },
  {
    text: "React and design systems.",
    pieces: ["Skills", "Work"],
    title: "What you’re good at",
    note: "Your skills get their own section, next to the work that proves them.",
  },
  {
    text: "I want something clean and fast.",
    pieces: ["Picture"],
    title: "How it should feel",
    note: "The style comes from your words too: bright paper, one typeface, lots of room.",
  },
];

const places: IconName[] = ["linkedin", "github", "instagram", "resume"];

const lastStep = phrases.length + 1;
const steps = Array.from({ length: lastStep + 1 }, (_, i) => i);

export function Story() {
  const [step, setStep] = useState(0);
  const markersRef = useRef<HTMLDivElement>(null);

  // One marker per step is stacked down the track. The one at mid-screen is the step.
  useEffect(() => {
    const markers = [...(markersRef.current?.children ?? [])];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setStep(markers.indexOf(entry.target));
        }
      },
      { rootMargin: "-50% 0px" },
    );
    markers.forEach((marker) => observer.observe(marker));
    return () => observer.disconnect();
  }, []);

  const captions = [
    {
      title: "Start from a few sentences",
      note: "Describe yourself or your product, or paste your resume. The AI picks the sections your site needs.",
    },
    ...phrases,
    {
      title: "One link, everywhere",
      note: "Publish in one click. Each share link is tagged, so you can see if views came from LinkedIn or GitHub.",
    },
  ];
  const inked = phrases.slice(0, step).flatMap((phrase) => phrase.pieces);
  const published = step === lastStep;

  return (
    <div className="story-track relative -mt-[6vh] h-[420vh] desk:-mt-[12vh] desk:h-[520vh]">
      <div ref={markersRef} aria-hidden="true" className="absolute inset-0 grid">
        {steps.map((i) => (
          <span key={i} />
        ))}
      </div>

      <div className="sticky top-0 flex h-dvh items-center overflow-clip">
        <div className="wrap grid items-center gap-7 desk:grid-cols-12 desk:gap-0">
          <div className="relative z-2 desk:col-span-4">
            <p className="text-[1.375rem] leading-[1.22] font-medium tracking-[-0.03em] text-balance desk:text-[2.125rem]">
              {phrases.map(({ text }, i) => (
                <span
                  key={text}
                  className={`transition-colors duration-700 ${
                    step === i + 1 || published || step === 0 ? "text-fg" : "text-muted"
                  }`}
                >
                  {text}{" "}
                </span>
              ))}
            </p>
            <ol className="mt-6 grid desk:mt-10">
              {captions.map(({ title, note }, i) => (
                <li
                  key={title}
                  className={`col-start-1 row-start-1 max-w-[26em] transition duration-500 ease-settle ${
                    i === step
                      ? "delay-150"
                      : i < step
                        ? "-translate-y-4 opacity-0"
                        : "translate-y-4 opacity-0"
                  }`}
                >
                  <h3 className="text-heading">{title}</h3>
                  <p className="mt-1.5 text-pretty text-soft">{note}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="relative perspective-[90rem] desk:col-span-8 desk:pl-[9%] min-[88rem]:-mr-[5%]">
            <div className="story-sheet sheet-box origin-bottom">
              <Sheet
                site={sites.portfolio}
                inked={(name) => inked.includes(name)}
                draft={step < phrases.length}
              />
            </div>
            <div
              aria-hidden="true"
              className={`absolute -bottom-11 left-1/2 flex -translate-x-1/2 items-center gap-4 lit rounded-full border border-line-strong bg-surface py-2 pr-2 pl-5 transition duration-700 ease-settle desk:-bottom-8 desk:left-[42%] desk:text-lg ${
                published ? "delay-200" : "translate-y-8 opacity-0"
              }`}
            >
              folio.site/maya
              <span className="flex">
                {places.map((name, i) => (
                  <span
                    key={name}
                    style={{ transitionDelay: published ? `${350 + i * 80}ms` : undefined }}
                    className={`grid size-9 place-items-center rounded-full text-soft transition duration-700 ease-settle not-first:-ml-1 desk:size-10 ${
                      published ? "" : "-translate-x-6 opacity-0"
                    }`}
                  >
                    <Icon name={name} />
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
