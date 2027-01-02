import type { Change } from "./change";
import { elementInfo } from "./clean";
import { changeClasses } from "./edit";
import { fontIds, fonts, fontStack, kinds, pairOf, weightsOf, type Font, type FontId } from "./theme";
import type { Site } from "./types";

/*
 * What the Text tab offers. Each option is a class or a few that go on top of the design's own and
 * win with `!`, like the toolbar's. The values are fixed steps, so the canvas has their CSS already.
 */

/** As React writes styles. Shows an option outside the page, with the page's theme around it. */
type Look = Record<string, string | number>;
export type Option = { id: string; label: string; classes: readonly string[]; look: Look };

const option = (id: string, label: string, look: Look, ...classes: string[]): Option => ({
  id,
  label,
  look,
  // In a class, a space is written as an underscore.
  classes: classes.map((name) => `${name.replaceAll(" ", "_")}!`),
});

const weightNames = ["thin", "extralight", "light", "normal", "medium", "semibold", "bold", "extrabold", "black"];

/** The large ones shrink with the screen, so they fit on a phone. */
const sizes = [
  ["xs", "Tiny", "0.75rem"],
  ["s", "Small", "0.875rem"],
  ["m", "Normal", "1rem"],
  ["l", "Large", "clamp(1.125rem,1.6vw,1.375rem)"],
  ["xl", "Larger", "clamp(1.375rem,2.6vw,2rem)"],
  ["2xl", "Heading", "clamp(1.75rem,4.2vw,3.25rem)"],
  ["3xl", "Big", "clamp(2.25rem,6.5vw,5rem)"],
  ["4xl", "Huge", "clamp(2.75rem,10vw,8rem)"],
  ["5xl", "Giant", "clamp(3.25rem,15vw,13rem)"],
] as const;

const spacings = [
  ["tightest", "Tightest", "-0.06em"],
  ["tight", "Tight", "-0.03em"],
  ["normal", "Normal", "0em"],
  ["wide", "Wide", "0.03em"],
  ["wider", "Wider", "0.1em"],
  ["widest", "Widest", "0.2em"],
] as const;

const lineHeights = [
  ["solid", "Solid", "0.9"],
  ["tight", "Tight", "1.05"],
  ["snug", "Snug", "1.25"],
  ["normal", "Normal", "1.5"],
  ["loose", "Loose", "1.75"],
  ["double", "Double", "2"],
] as const;

const invisible = "[-webkit-text-fill-color:transparent]";
const accent = "var(--color-accent)";
const ink = "var(--color-ink)";

/** Always from the theme's own colors, so a gradient follows them. */
const gradients = [
  ["fade", "Accent to text", `linear-gradient(100deg,${accent},${ink})`],
  ["sunrise", "Text to accent", `linear-gradient(180deg,${ink} 25%,${accent})`],
  ["rainbow", "Rainbow", `linear-gradient(100deg in oklch longer hue,${accent},${accent})`],
  ["mist", "Fading out", `linear-gradient(180deg,${ink} 30%,color-mix(in oklab,${ink} 45%,transparent))`],
  ["shine", "Shine", `linear-gradient(100deg,${ink} 35%,${accent} 50%,${ink} 65%)`],
] as const;

export const controls = {
  font: [
    option("heading", "Headline font", { fontFamily: "var(--font-heading)" }, "font-heading"),
    option("body", "Text font", { fontFamily: "var(--font-body)" }, "font-body"),
    ...fontIds.map((id) => option(id, fonts[id].family, { fontFamily: fontStack(fonts[id]) }, `font-${id}`)),
  ],
  weight: weightNames.map((name, i) =>
    option(String((i + 1) * 100), name[0].toUpperCase() + name.slice(1), { fontWeight: (i + 1) * 100 }, `font-${name}`),
  ),
  size: sizes.map(([id, label, value]) => option(id, label, { fontSize: value }, `text-[${value}]`)),
  spacing: spacings.map(([id, label, value]) => option(id, label, { letterSpacing: value }, `tracking-[${value}]`)),
  lines: lineHeights.map(([id, label, value]) => option(id, label, { lineHeight: value }, `leading-[${value}]`)),
  align: [
    option("left", "Left", { textAlign: "left" }, "text-left"),
    option("center", "Center", { textAlign: "center" }, "text-center"),
    option("right", "Right", { textAlign: "right" }, "text-right"),
  ],
  case: [
    option("none", "As typed", { textTransform: "none" }, "normal-case"),
    option("upper", "UPPERCASE", { textTransform: "uppercase" }, "uppercase"),
    option("lower", "lowercase", { textTransform: "lowercase" }, "lowercase"),
    option("capital", "Capitalized", { textTransform: "capitalize" }, "capitalize"),
  ],
  slant: [
    option("upright", "Upright", { fontStyle: "normal" }, "not-italic"),
    option("italic", "Italic", { fontStyle: "italic" }, "italic"),
  ],
  effect: [
    ...gradients.map(([id, label, value]) =>
      option(
        id,
        label,
        { backgroundImage: value, backgroundClip: "text", WebkitTextFillColor: "transparent", paddingBottom: "0.2em" },
        `bg-[${value}]`,
        "bg-clip-text",
        invisible,
        // The gradient only reaches as far as the box, and on tight lines letters such as g don't fit in it.
        "pb-[0.2em]",
      ),
    ),
    option(
      "hollow",
      "Hollow",
      { WebkitTextFillColor: "transparent", WebkitTextStroke: "0.02em currentColor" },
      invisible,
      "[-webkit-text-stroke:0.02em currentColor]",
    ),
    option(
      "outline",
      "Outlined",
      { WebkitTextFillColor: "var(--color-page)", WebkitTextStroke: "0.05em currentColor", paintOrder: "stroke fill" },
      "[-webkit-text-fill-color:var(--color-page)]",
      "[-webkit-text-stroke:0.05em currentColor]",
      "[paint-order:stroke fill]",
    ),
  ],
} satisfies Record<string, Option[]>;

export type Control = keyof typeof controls;
const names = Object.keys(controls) as Control[];
export const gradientIds: readonly string[] = gradients.map(([id]) => id);

/** Several options at once, for texts with a common job. Alignment stays as it is. */
type Style = Partial<Record<Exclude<Control, "align">, string>>;
export type TextStyle = { id: string; label: string; style: Style };
export const textStyles: TextStyle[] = [
  { id: "poster", label: "Poster", style: { font: "anton", weight: "400", size: "5xl", spacing: "normal", lines: "solid", case: "upper" } },
  { id: "headline", label: "Headline", style: { font: "heading", size: "4xl", spacing: "tight", lines: "tight", case: "none" } },
  { id: "subhead", label: "Subhead", style: { font: "heading", size: "2xl", spacing: "tight", lines: "tight", case: "none" } },
  { id: "lead", label: "Lead", style: { font: "body", weight: "400", size: "xl", spacing: "normal", lines: "snug", case: "none" } },
  { id: "body", label: "Body", style: { font: "body", weight: "400", size: "m", spacing: "normal", lines: "normal", case: "none" } },
  { id: "caption", label: "Caption", style: { font: "body", weight: "400", size: "s", spacing: "normal", lines: "normal", case: "none" } },
  { id: "label", label: "Label", style: { font: "ibm-plex-mono", weight: "400", size: "xs", spacing: "wider", lines: "normal", case: "upper" } },
  { id: "quote", label: "Quote", style: { font: "newsreader", weight: "300", size: "2xl", spacing: "tight", lines: "snug", case: "none", slant: "italic" } },
  { id: "note", label: "Handwritten note", style: { font: "caveat", weight: "500", size: "2xl", spacing: "normal", lines: "tight", case: "none" } },
  { id: "typewriter", label: "Typewriter", style: { font: "ibm-plex-mono", weight: "400", size: "l", spacing: "normal", lines: "normal", case: "none" } },
  { id: "groovy", label: "Groovy", style: { font: "shrikhand", weight: "400", size: "4xl", spacing: "normal", lines: "tight", case: "none" } },
  { id: "hollow", label: "Hollow", style: { font: "anton", weight: "400", size: "5xl", spacing: "wide", lines: "solid", case: "upper", effect: "hollow" } },
];

const find = (control: Control, id: string): Option => controls[control].find((item) => item.id === id)!;
const picks = (style: Style) => Object.entries(style).map(([control, id]) => find(control as Control, id));

/** What a style looks like, for showing it outside the page. */
export const lookOf = ({ style }: TextStyle): Look => Object.assign({}, ...picks(style).map(({ look }) => look));

const classesOf = (control: Control) => controls[control].flatMap(({ classes }) => classes);
const byControl = Object.fromEntries(names.map((name) => [name, new Set<string>(classesOf(name))])) as Record<Control, Set<string>>;
/** All of them, so that the canvas can have their CSS before anyone needs it. */
export const textClasses: readonly string[] = [...new Set(names.flatMap(classesOf))];

/** One option instead of the one that control had. Null goes back to the design's own. */
export const setText = (site: Site, id: string, control: Control, choice: string | null): Change =>
  changeClasses(site, id, (classes) => [
    ...classes.filter((name) => !byControl[control].has(name)),
    ...(choice === null ? [] : find(control, choice).classes),
  ]);

/** Everything a style says, and nothing that was set here before except the alignment. */
export const applyTextStyle = (site: Site, id: string, { style }: TextStyle): Change =>
  changeClasses(site, id, (classes) => [
    ...classes.filter((name) => byControl.align.has(name) || !textClasses.includes(name)),
    ...picks(style).flatMap(({ classes }) => classes),
  ]);

/** Takes off everything that was set by hand, also with the toolbar. */
export const resetText = (site: Site, id: string): Change =>
  changeClasses(site, id, (classes) => classes.filter((name) => !textClasses.includes(name)));

export type TextInfo = {
  /** What is chosen for each control. Controls left as designed aren't in it. */
  chosen: Partial<Record<Control, string>>;
  style: string | null;
  /** The font it shows in. */
  font: Font;
  /** Gradients and outlines would take away a button's own background. */
  canHaveEffect: boolean;
  words: string;
};

/** How a text is set now, or null if this isn't a text on the page. */
export function textInfo(site: Site, id: string): TextInfo | null {
  for (const { html } of site.sections) {
    const info = elementInfo(html, id);
    if (!info) continue;
    if (info.tag === "img") return null;
    const own = new Set(info.classes);
    const chosen: TextInfo["chosen"] = {};
    for (const control of names) {
      const now = controls[control].find(({ classes }) => classes.every((name) => own.has(name)));
      if (now) chosen[control] = now.id;
    }
    const style = textStyles.find(
      ({ style }) => names.every((name) => name === "align" || chosen[name] === (style as Partial<Record<Control, string>>)[name]),
    );
    return {
      chosen,
      style: style?.id ?? null,
      font: shownFont(site, info.around),
      canHaveEffect: !info.classes.some((name) => /^(.*:)?bg-/.test(name) && !byControl.effect.has(name)),
      words: info.words,
    };
  }
  return null;
}

/** The nearest element that names a font decides. Headlines have one without a class. */
function shownFont(site: Site, around: { tag: string; classes: string[] }[]): Font {
  const { heading, body } = pairOf(site.theme);
  for (const { tag, classes } of around) {
    // One set by hand wins over the design's.
    const named = [...classes].sort((a, b) => Number(b.endsWith("!")) - Number(a.endsWith("!")));
    for (const name of named) {
      const id = name.match(/^font-([a-z-]+)!?$/)?.[1];
      if (id === "heading") return heading;
      if (id === "body") return body;
      if (id && Object.hasOwn(fonts, id)) return fonts[id as FontId];
    }
    if (/^h[1-6]$/.test(tag)) return heading;
  }
  return body;
}

export const isBoldPossible = (font: Font) => weightsOf(font).some((weight) => weight >= 600);

/** The fonts of each kind, for a list with headings. */
export const fontGroups = (Object.keys(kinds) as (keyof typeof kinds)[]).map((kind) => ({
  label: kinds[kind].label,
  ids: fontIds.filter((id) => fonts[id].kind === kind),
}));
