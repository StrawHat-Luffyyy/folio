import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { Icon } from "@/components/icons";
import type { Change } from "@/lib/site/change";
import { fontGroups } from "@/lib/site/text";
import { allFonts, fontFaces, fonts, fontStack, type FontId } from "@/lib/site/theme";
import type { Site } from "@/lib/site/types";
import type { Try } from "./editor";

/** Our own UI already has Geist. Loading it under the same name again would make the app flicker. */
const sampleFonts = fontFaces(allFonts.filter(({ family }) => family !== "Geist"));

/** Lets a panel show the sites' fonts. The browser fetches each one when a text in it is drawn. */
export const SampleFonts = () => (
  <style href="sample-fonts" precedence="default">
    {sampleFonts}
  </style>
);

/** A choice that shows itself. Off screen it isn't drawn, so its font isn't fetched yet either. */
export const tile =
  "rounded-control border border-line-strong bg-raised transition [content-visibility:auto] [contain-intrinsic-height:auto_4rem] hover:border-muted aria-pressed:border-fg aria-pressed:shadow-[0_0_0_1px_var(--color-fg)]";

/** Shows a change on the page while the mouse or the keyboard is on its button. */
export const trying = (onTry: Try, change: (site: Site) => Change) => tryProps((on) => onTry(on ? change : null));

function tryProps(show: (on: boolean) => void) {
  return {
    // A finger has no way to point at something without choosing it.
    onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && show(true),
    onPointerLeave: (event: PointerEvent) => event.pointerType === "mouse" && show(false),
    onFocus: (event: FocusEvent) => event.target.matches(":focus-visible") && show(true),
    onBlur: () => show(false),
  };
}

/** One font out of all of them. Closed it shows the current one, and open a list by kind. */
export function FontPicker({
  label,
  current,
  name,
  extra = [],
  onPick,
  onTry,
}: {
  label: string;
  current: FontId | null;
  /** What to say when it isn't simply the name of `current`. */
  name?: string;
  /** Choices that come before the fonts. */
  extra?: { label: string; isOn: boolean; family: string; onPick: () => void; onTry: (on: boolean) => void }[];
  onPick: (id: FontId) => void;
  onTry: (id: FontId | null) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isOpen) list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
  }, [isOpen]);

  const row =
    "flex min-h-11 w-full items-center justify-between gap-3 rounded-[0.4375rem] px-3 text-left text-lg leading-tight [content-visibility:auto] [contain-intrinsic-height:2.5rem] hover:bg-line aria-pressed:bg-line-strong desk:min-h-10";
  const family = current && fontStack(fonts[current]);

  return (
    <div>
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen(!isOpen)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-control border border-line-strong bg-raised px-3 py-2 text-left transition hover:border-muted"
      >
        <span className="min-w-0">
          <span className="block text-[0.6875rem] text-soft">{label}</span>
          <span className="block truncate text-lg leading-tight" style={{ fontFamily: family ?? undefined }}>
            {name ?? (current && fonts[current].family)}
          </span>
        </span>
        <Icon name="chevron" className={`size-4 shrink-0 text-soft transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && (
        <div
          ref={list}
          role="group"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            setOpen(false);
            button.current?.focus();
          }}
          className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-control border border-line bg-bg p-1.5"
        >
          {extra.map((item) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={item.isOn}
              onClick={item.onPick}
              {...tryProps(item.onTry)}
              style={{ fontFamily: item.family }}
              className={row}
            >
              {item.label}
            </button>
          ))}
          {fontGroups.map(({ label: kind, ids }) => (
            <div key={kind} role="group" aria-label={kind}>
              <p className="px-3 pt-3 pb-1 text-[0.6875rem] text-muted">{kind}</p>
              {ids.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === current}
                  onClick={() => onPick(id)}
                  {...tryProps((on) => onTry(on ? id : null))}
                  style={{ fontFamily: fontStack(fonts[id]) }}
                  className={row}
                >
                  {fonts[id].family}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
