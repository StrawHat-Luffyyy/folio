import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { setTheme, type ThemeChange } from "@/lib/site/change";
import { accents, allFonts, fontFaces, fontStack, pairings, type PairingId } from "@/lib/site/theme";
import type { Theme } from "@/lib/site/types";
import type { Edit } from "./editor";
import { Segments } from "./icon-button";

/** Our own UI already has Geist. Loading it under the same name again would make the app flicker. */
const sampleFonts = fontFaces(allFonts.filter(({ family }) => family !== "Geist"));

export function LookPanel({
  theme,
  edit,
  onTryAccent,
}: {
  theme: Theme;
  edit: Edit;
  /** Shows a color on the page without keeping it. Null goes back. */
  onTryAccent: (color: string | null) => void;
}) {
  const change = (next: ThemeChange) => edit("theme", (site) => setTheme(site, next));
  const { accent } = theme.colors;

  return (
    <>
      <style href="sample-fonts" precedence="default">
        {sampleFonts}
      </style>
      <Group title="Accent color">
        <div className="flex flex-wrap items-center gap-1 desk:gap-2">
          {accents.map(({ name, color }) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={accent === color}
              onClick={() => change({ colors: { accent: color } })}
              className="group grid size-11 place-items-center rounded-full desk:size-7"
            >
              <span
                style={{ background: color }}
                className="size-7 rounded-full shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-light)_20%,transparent)] outline-2 outline-offset-2 outline-transparent transition group-aria-pressed:outline-solid desk:size-6.5"
              />
            </button>
          ))}
          <ColorPicker
            color={accent}
            onTry={onTryAccent}
            onPick={(color) => {
              onTryAccent(null);
              change({ colors: { accent: color } });
            }}
          />
        </div>
      </Group>
      <Group title="Fonts" note="headline / text">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(pairings) as PairingId[]).map((id) => {
            const { label, heading, body } = pairings[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={theme.fonts === id}
                onClick={() => change({ fonts: id })}
                className="min-w-0 rounded-control border border-line-strong bg-raised px-3 py-2.5 text-left transition hover:border-muted aria-pressed:border-fg aria-pressed:shadow-[0_0_0_1px_var(--color-fg)]"
              >
                <span style={{ fontFamily: fontStack(heading) }} className="block text-xl leading-tight">
                  {label}
                </span>
                <span
                  style={{ fontFamily: fontStack(body) }}
                  className="mt-1 block truncate text-[0.6875rem] text-soft"
                >
                  {heading.family === body.family ? body.family : `${heading.family} / ${body.family}`}
                </span>
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Corners">
        <Segments
          label="Corners"
          options={[["sharp", "Sharp"], ["soft", "Soft"], ["round", "Round"]]}
          value={theme.corners}
          onChange={(corners) => change({ corners })}
        />
      </Group>
      <Group title="Mode">
        <Segments
          label="Mode"
          options={[["light", "Light"], ["dark", "Dark"]]}
          value={theme.mode}
          onChange={(mode) => change({ mode })}
        />
      </Group>
    </>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line p-4">
      <h2 className="mb-3 flex justify-between text-sm font-medium">
        {title}
        {note && <span className="font-normal text-muted">{note}</span>}
      </h2>
      {children}
    </section>
  );
}

/** Dragging through the colors only tries them. Closing the picker is the one change that counts. */
function ColorPicker({
  color,
  onTry,
  onPick,
}: {
  color: string;
  onTry: (color: string) => void;
  onPick: (color: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pick = useEffectEvent(onPick);

  useEffect(() => {
    const node = input.current;
    if (!node) return;
    // React's onChange runs on every step. The browser's own change event runs once, at the end.
    const done = () => pick(node.value);
    node.addEventListener("change", done);
    return () => node.removeEventListener("change", done);
  }, []);

  return (
    <input
      ref={input}
      type="color"
      aria-label="Custom accent color"
      title="Custom color"
      value={color}
      onChange={(event) => onTry(event.target.value)}
      className="h-11 w-12 cursor-pointer rounded-control border border-line-strong bg-raised p-1 desk:h-7 desk:w-10"
    />
  );
}
