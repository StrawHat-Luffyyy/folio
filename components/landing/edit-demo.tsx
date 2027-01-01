"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons";
import arches from "@/public/samples/arches.webp";

type Look = { size: number; weight: number; centered: boolean; dark: boolean };
type Edit = { ask?: string; change: string; before: Look };

const start: Look = { size: 104, weight: 500, centered: false, dark: false };
const sizes = { min: 64, max: 160 };
const weights = [
  ["Light", 300],
  ["Medium", 500],
  ["Bold", 800],
] as const;

/** The handles of the selection around the name. */
const corners = [
  "-top-[9px] -left-[9px]",
  "-top-[9px] -right-[9px]",
  "-bottom-[9px] -left-[9px]",
  "-right-[9px] -bottom-[9px]",
];

/** A page people can really change, by asking or by hand, with undo. */
export function EditDemo() {
  const [look, setLook] = useState(start);
  const [edits, setEdits] = useState<Edit[]>([]);
  const last = edits.at(-1);

  function apply(change: string, next: Partial<Look>, ask?: string) {
    setEdits([...edits, { ask, change, before: look }]);
    setLook({ ...look, ...next });
  }

  /** Dragging the slider is one edit, however many steps it takes. */
  function resize(size: number) {
    const dragging = last && !last.ask && last.change.startsWith("Name: size");
    const before = dragging ? last.before : look;
    const edit = { change: `Name: size ${before.size} → ${size}`, before };
    setEdits([...(dragging ? edits.slice(0, -1) : edits), edit]);
    setLook({ ...look, size });
  }

  function undo() {
    if (!last) return;
    setLook(last.before);
    setEdits(edits.slice(0, -1));
  }

  const bigger = Math.min(look.size + 21, sizes.max);
  const requests = [
    {
      ask: "Make my name bigger",
      off: look.size >= sizes.max,
      run: (ask: string) => apply(`Name: size ${look.size} → ${bigger}`, { size: bigger }, ask),
    },
    look.centered
      ? {
          ask: "Move the intro back left",
          off: false,
          run: (ask: string) => apply("Intro: center → left", { centered: false }, ask),
        }
      : {
          ask: "Center the intro",
          off: false,
          run: (ask: string) => apply("Intro: left → center", { centered: true }, ask),
        },
    look.dark
      ? {
          ask: "Make it light again",
          off: false,
          run: (ask: string) => apply("Theme: dark → light", { dark: false }, ask),
        }
      : {
          ask: "Make it dark",
          off: false,
          run: (ask: string) => apply("Theme: light → dark", { dark: true }, ask),
        },
  ];

  const panel = "arrive lit rounded-card border border-line-strong bg-surface p-4 desk:p-5";

  return (
    <div data-arrive="" className="relative grid gap-3 desk:block">
      <div className="arrive sheet-box">
        <div
          aria-hidden="true"
          className={`relative isolate aspect-square overflow-hidden rounded-card border border-line-strong p-8 transition-colors duration-700 [--spacing:calc(100cqw/200)] desk:aspect-2/1 desk:[--spacing:calc(100cqw/320)] ${
            look.dark ? "bg-bg text-fg" : "bg-fg text-bg"
          }`}
        >
          <p className="type-5 font-medium">folio.site/maya</p>
          <div className="absolute right-8 -bottom-2 -z-1 h-76 w-104 overflow-hidden round-2 desk:h-64 desk:w-92">
            <Image
              src={arches}
              alt=""
              fill
              sizes="(width >= 56.25rem) 24rem, 52vw"
              className={`object-cover transition-[filter] duration-700 ${look.dark ? "brightness-50 contrast-125" : ""}`}
            />
          </div>
          <div
            className="grid transition-[grid-template-columns] duration-700 ease-settle max-desk:pt-22 desk:pt-22"
            style={{ gridTemplateColumns: look.centered ? "1fr auto 1fr" : "0fr auto 1fr" }}
          >
            <div className={`col-start-2 ${look.centered ? "text-center" : ""}`}>
              <p
                className={`relative w-fit leading-[1.05] tracking-[-0.055em] whitespace-nowrap outline-[1.5px] outline-offset-4 outline-current transition-[font-size,font-variation-settings] duration-500 ease-settle ${
                  look.centered ? "mx-auto" : ""
                }`}
                style={{
                  fontSize: `calc(var(--spacing) * ${look.size / 4})`,
                  fontVariationSettings: `"wght" ${look.weight}`,
                }}
              >
                Maya Okafor
                {corners.map((corner) => (
                  <span
                    key={corner}
                    className={`absolute size-[0.5rem] border-[1.5px] border-current transition-colors duration-700 ${corner} ${look.dark ? "bg-bg" : "bg-fg"}`}
                  />
                ))}
              </p>
              <p className="mt-7 max-w-[34em] type-6.5 max-desk:max-w-[22em]">
                I build fast, accessible interfaces for products people use every day.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div
        style={{ "--delay": "260ms" } as CSSProperties}
        className={`${panel} desk:absolute desk:-bottom-16 desk:left-[4%] desk:w-[29rem]`}
      >
        <h3 className="text-heading">Ask for it</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {requests.map(({ ask, off, run }) => (
            <button
              key={ask}
              type="button"
              disabled={off}
              onClick={() => run(ask)}
              className="lit min-h-11 rounded-full border border-line-strong bg-raised px-4 text-sm transition hover:border-muted active:scale-[0.97] disabled:text-muted desk:min-h-10"
            >
              {ask}
            </button>
          ))}
        </div>
        <div className="mt-4 flex min-h-11 items-center justify-between gap-3 border-t border-line pt-3 text-sm">
          <p role="status" className="text-soft tabular-nums">
            {last ? last.change : "The AI changes only what you asked."}
          </p>
          {last && (
            <button
              type="button"
              onClick={undo}
              className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 font-medium transition-colors hover:text-soft"
            >
              <Icon name="undo" />
              Undo
            </button>
          )}
        </div>
      </div>

      <div
        style={{ "--delay": "160ms" } as CSSProperties}
        className={`${panel} desk:absolute desk:-top-16 desk:right-[4%] desk:w-72`}
      >
        <h3 className="text-heading">Or do it by hand</h3>
        <label className="mt-4 block text-sm text-soft">
          <span className="flex justify-between">
            Size <span className="text-fg tabular-nums">{look.size}</span>
          </span>
          <input
            type="range"
            min={sizes.min}
            max={sizes.max}
            value={look.size}
            onChange={(event) => resize(Number(event.target.value))}
            className="mt-1 h-11 w-full cursor-pointer accent-solid desk:h-8"
          />
        </label>
        <div role="group" aria-label="Weight" className="mt-2 grid grid-cols-3 gap-1 rounded-control bg-raised p-1">
          {weights.map(([name, weight]) => (
            <button
              key={name}
              type="button"
              aria-pressed={look.weight === weight}
              onClick={() => {
                if (weight !== look.weight) apply(`Name: weight ${look.weight} → ${weight}`, { weight });
              }}
              className="min-h-11 rounded-[0.4375rem] text-sm text-soft transition hover:text-fg aria-pressed:bg-line-strong aria-pressed:text-fg desk:min-h-9"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
