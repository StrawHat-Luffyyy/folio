import { useEffect, useEffectEvent, useRef } from "react";
import { setTheme, type ThemeChange } from "@/lib/site/change";
import { fontGroups } from "@/lib/site/text";
import { accents, fonts, fontStack, mixOf, pairingIds, pairings } from "@/lib/site/theme";
import type { Theme } from "@/lib/site/types";
import type { Edit, Try } from "./editor";
import { FontPicker, SampleFonts, tile, trying } from "./font-picker";
import { Group, Segments } from "./icon-button";

/** The pairings by what kind of font their headline has. */
const pairingGroups = fontGroups
  .map(({ label, ids }) => ({ label, ids: pairingIds.filter((id) => ids.includes(pairings[id].heading)) }))
  .filter(({ ids }) => ids.length > 0);

export function LookPanel({
  theme,
  shownAccent,
  edit,
  onTry,
}: {
  theme: Theme;
  /** The accent on the page right now, which can be one that is only being tried. */
  shownAccent: string;
  edit: Edit;
  onTry: Try;
}) {
  const change = (next: ThemeChange) => edit("theme", (site) => setTheme(site, next));
  const { accent } = theme.colors;
  const mix = mixOf(theme.fonts);
  // Leaving while something is tried takes its button away before the pointer can leave it.
  useEffect(() => () => onTry(null), [onTry]);

  return (
    <>
      <SampleFonts />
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
            color={shownAccent}
            onTry={(color) => onTry((site) => setTheme(site, { colors: { accent: color } }))}
            onPick={(color) => change({ colors: { accent: color } })}
          />
        </div>
      </Group>
      <Group title="Fonts" note="headline / text">
        <div className="grid gap-5">
          {pairingGroups.map(({ label, ids }) => (
            <div key={label} role="group" aria-label={label}>
              <h3 className="mb-2 text-[0.8125rem] text-soft">{label}</h3>
              <div className="grid grid-cols-2 gap-2">
                {ids.map((id) => {
                  const [heading, body] = [fonts[pairings[id].heading], fonts[pairings[id].body]];
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={theme.fonts === id}
                      onClick={() => change({ fonts: id })}
                      {...trying(onTry, (site) => setTheme(site, { fonts: id }))}
                      className={`min-w-0 px-3 py-2.5 text-left ${tile}`}
                    >
                      <span style={{ fontFamily: fontStack(heading) }} className="block truncate text-xl leading-tight">
                        {pairings[id].label}
                      </span>
                      <span style={{ fontFamily: fontStack(body) }} className="mt-1 block truncate text-[0.6875rem] text-soft">
                        {heading === body ? body.family : `${heading.family} / ${body.family}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Group>
      <Group title="Mix your own">
        <div className="grid gap-3">
          {(["heading", "body"] as const).map((part) => (
            <FontPicker
              key={part}
              label={part === "heading" ? "Headline font" : "Text font"}
              current={mix[part]}
              onPick={(id) => change({ fonts: { ...mix, [part]: id } })}
              onTry={(id) => onTry(id && ((site) => setTheme(site, { fonts: { ...mix, [part]: id } })))}
            />
          ))}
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
