import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/button";
import {
  applyTextStyle,
  controls,
  gradientIds,
  lookOf,
  resetText,
  setText,
  textInfo,
  textStyles,
  type Control,
  type Option,
} from "@/lib/site/text";
import { fonts, fontStack, themeValues, weightsOf, type FontId } from "@/lib/site/theme";
import type { Site } from "@/lib/site/types";
import type { Edit, Try } from "./editor";
import { FontPicker, SampleFonts, tile, trying } from "./font-picker";
import { Group } from "./icon-button";

/** Everything about how the selected text looks. Each choice shows itself, and the page shows it too. */
export function TextPanel({ site, id, edit, onTry }: { site: Site; id: string | null; edit: Edit; onTry: Try }) {
  const info = id ? textInfo(site, id) : null;
  // Another text can be selected while something is tried, and then its button is gone.
  useEffect(() => () => onTry(null), [onTry]);

  if (!id || !info) {
    return (
      <div className="grid gap-1 p-4">
        <h2 className="text-sm font-medium">No text selected</h2>
        <p className="text-sm text-soft">Click a text on the page to change its font, size, spacing and effects.</p>
      </div>
    );
  }

  const { chosen, font } = info;
  const words = info.words.length > 24 ? `${info.words.slice(0, 24).replace(/\s+\S*$/, "")}…` : info.words;
  const colors = { ...themeValues(site.theme), background: "var(--color-page)", color: "var(--color-ink)" } as CSSProperties;
  const shownIn = { fontFamily: fontStack(font) };
  const weights = weightsOf(font);
  const isChanged = Object.keys(chosen).length > 0;

  function choose(control: Control, option: string | null) {
    edit("style", (now) => setText(now, id!, control, option));
  }

  /** Pressing what is on already takes it off again. */
  const props = (control: Control, { id: option, label }: Option) => ({
    type: "button" as const,
    title: label,
    "aria-pressed": chosen[control] === option,
    onClick: () => choose(control, chosen[control] === option ? null : option),
    ...trying(onTry, (now) => setText(now, id!, control, option)),
  });

  const steps = (control: Control, children: (option: Option) => ReactNode, options: Option[] = controls[control]) => (
    <div role="group" className={`grid gap-2 ${options.length % 3 ? "grid-cols-2" : "grid-cols-3"}`}>
      {options.map((option) => (
        <button key={option.id} {...props(control, option)} className={`min-h-11 min-w-0 overflow-hidden px-1.5 py-1 text-sm ${tile}`}>
          {children(option)}
        </button>
      ))}
    </div>
  );

  const effects = (options: Option[]) => (
    <div role="group" className="grid grid-cols-2 gap-2">
      {options.map((option) => (
        <button key={option.id} {...props("effect", option)} className={`min-w-0 overflow-hidden text-left ${tile}`}>
          <span style={colors} className="block px-3 pt-2.5 pb-1.5">
            <span style={{ ...shownIn, ...option.look }} className="block truncate text-2xl leading-tight font-bold">
              {words}
            </span>
          </span>
          <span className="block px-3 py-1.5 text-[0.6875rem] text-soft">{option.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    // It shows the user's own words, so PostHog doesn't get them.
    <div className="ph-no-capture">
      <SampleFonts />
      <Group title="Text styles">
        <div className="grid grid-cols-2 gap-2">
          {textStyles
            .filter(({ style }) => info.canHaveEffect || !style.effect)
            .map((style) => {
              const { fontSize, ...look } = lookOf(style);
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={info.style === style.id}
                  onClick={() => edit("style", (now) => applyTextStyle(now, id, style))}
                  {...trying(onTry, (now) => applyTextStyle(now, id, style))}
                  className={`min-w-0 overflow-hidden text-left ${tile}`}
                >
                  <span style={colors} className="flex h-14 items-center px-3">
                    <span style={{ ...look, lineHeight: 1.3, fontSize: sampleSize(fontSize) }} className="block truncate">
                      {words}
                    </span>
                  </span>
                  <span className="block px-3 py-1.5 text-[0.6875rem] text-soft">{style.label}</span>
                </button>
              );
            })}
        </div>
      </Group>
      <Group title="Font">
        <FontPicker
          label={chosen.font ? "Chosen for this text" : "As designed"}
          current={idOf(font.file)}
          extra={controls.font.slice(0, 2).map(({ id: option, label, look }) => ({
            label,
            isOn: chosen.font === option,
            // These two are the page's, so their names mean nothing out here.
            family: String(themeValues(site.theme)[look.fontFamily === "var(--font-heading)" ? "--font-heading" : "--font-body"]),
            onPick: () => choose("font", option),
            onTry: (on) => onTry(on ? (now) => setText(now, id, "font", option) : null),
          }))}
          onPick={(option) => choose("font", option)}
          onTry={(option) => onTry(option && ((now) => setText(now, id, "font", option)))}
        />
      </Group>
      <Group title="Weight" note={weights.length === 1 ? "this font has one" : undefined}>
        {weights.length > 1 &&
          steps(
            "weight",
            ({ label, look }) => <span style={{ ...shownIn, ...look }}>{label}</span>,
            controls.weight.filter(({ id: weight }) => weights.includes(Number(weight))),
          )}
      </Group>
      <Group title="Size" note="fits each screen">
        {steps("size", ({ id: size, label }) => (
          <span className="grid justify-items-center gap-0.5">
            <span style={{ ...shownIn, fontSize: `${0.75 + controls.size.findIndex((o) => o.id === size) * 0.15}rem` }} className="leading-none">
              Aa
            </span>
            <span className="text-[0.6875rem] text-soft">{label}</span>
          </span>
        ))}
      </Group>
      <Group title="Letter spacing">{steps("spacing", ({ label, look }) => <span style={{ ...shownIn, ...look }}>{label}</span>)}</Group>
      <Group title="Line height">
        {steps("lines", ({ label, look }) => (
          <span className="flex items-center justify-center gap-2">
            <span aria-hidden="true" style={look} className="text-[0.5rem] text-soft">
              ───<br />───<br />──
            </span>
            {label}
          </span>
        ))}
      </Group>
      <Group title="Alignment">{steps("align", ({ label }) => label)}</Group>
      <Group title="Letters">
        <div className="grid gap-2">
          {steps("case", ({ label }) => <span style={shownIn}>{label}</span>)}
          {steps("slant", ({ label, look }) => <span style={{ ...shownIn, ...look }}>{label}</span>)}
        </div>
      </Group>
      {info.canHaveEffect && (
        <>
          <Group title="Gradient">{effects(controls.effect.filter(({ id: effect }) => gradientIds.includes(effect)))}</Group>
          <Group title="Outline">
            {effects(
              controls.effect.filter(
                ({ id: effect }) =>
                  // One that is on stays in the list, so it can be taken off.
                  !gradientIds.includes(effect) && (effect !== "hollow" || !font.overlaps || chosen.effect === effect),
              ),
            )}
          </Group>
        </>
      )}
      {isChanged && (
        <div className="p-4">
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => edit("style", (now) => resetText(now, id), "Back to how it was designed.")}
            {...trying(onTry, (now) => resetText(now, id))}
          >
            Back to the design
          </Button>
        </div>
      )}
    </div>
  );
}

const idOf = (file: string) => (Object.keys(fonts) as FontId[]).find((id) => fonts[id].file === file) ?? null;

/** A panel is narrow. Small texts keep their size, and large ones only look larger than those. */
function sampleSize(size: string | number | undefined): string {
  const least = parseFloat(String(size).replace("clamp(", "")) || 1;
  return `${Math.min(least, 0.9 + least * 0.22)}rem`;
}
