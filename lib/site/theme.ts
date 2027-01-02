import type { Theme } from "./types";

export type FontKind = keyof typeof kinds;
export type Font = {
  family: string;
  kind: FontKind;
  /** What its files in public/fonts start with. */
  file: string;
  /** One file with a range of weights, or a file for each weight. */
  weights: [number, number] | { only: number[] };
  /** The variable file's axes, as in its name. `opsz` also draws finer strokes at large sizes. */
  axes?: "wght" | "opsz";
  italic: boolean;
  /** Its letters are drawn from overlapping shapes, which show when only the outline does. */
  overlaps?: boolean;
};

/** The groups people choose from, and what shows until a font has loaded. */
export const kinds = {
  sans: { label: "Modern sans", fallback: "system-ui, sans-serif" },
  minimal: { label: "Minimalist", fallback: "system-ui, sans-serif" },
  serif: { label: "Elegant serif", fallback: "Georgia, serif" },
  editorial: { label: "Editorial", fallback: "Georgia, serif" },
  mono: { label: "Monospace", fallback: "ui-monospace, monospace" },
  hand: { label: "Handwritten", fallback: "cursive" },
  display: { label: "Display", fallback: "system-ui, sans-serif" },
  condensed: { label: "Bold condensed", fallback: "Impact, sans-serif-condensed, sans-serif" },
  retro: { label: "Retro", fallback: "Georgia, serif" },
};

/** Hosted in public/fonts, with their licenses. An id is also a class, such as `font-anton`. */
export const fonts = {
  geist: { family: "Geist", kind: "sans", file: "geist", weights: [100, 900], italic: true, overlaps: true },
  inter: { family: "Inter", kind: "sans", file: "inter", weights: [100, 900], italic: true, overlaps: true },
  "dm-sans": { family: "DM Sans", kind: "sans", file: "dm-sans", weights: [100, 1000], italic: true, overlaps: true },
  manrope: { family: "Manrope", kind: "sans", file: "manrope", weights: [200, 800], italic: false, overlaps: true },
  "space-grotesk": { family: "Space Grotesk", kind: "sans", file: "space-grotesk", weights: [300, 700], italic: false },
  jost: { family: "Jost", kind: "minimal", file: "jost", weights: [100, 900], italic: true, overlaps: true },
  "bodoni-moda": { family: "Bodoni Moda", kind: "serif", file: "bodoni-moda", weights: [400, 900], axes: "opsz", italic: true, overlaps: true },
  cormorant: { family: "Cormorant", kind: "serif", file: "cormorant", weights: [300, 700], italic: true, overlaps: true },
  fraunces: { family: "Fraunces", kind: "editorial", file: "fraunces", weights: [100, 900], italic: true, overlaps: true },
  newsreader: { family: "Newsreader", kind: "editorial", file: "newsreader", weights: [200, 800], italic: true, overlaps: true },
  "instrument-serif": { family: "Instrument Serif", kind: "editorial", file: "instrument-serif", weights: { only: [400] }, italic: true },
  "jetbrains-mono": { family: "JetBrains Mono", kind: "mono", file: "jetbrains-mono", weights: [100, 800], italic: true },
  "ibm-plex-mono": { family: "IBM Plex Mono", kind: "mono", file: "ibm-plex-mono", weights: { only: [400, 700] }, italic: true },
  caveat: { family: "Caveat", kind: "hand", file: "caveat", weights: [400, 700], italic: false, overlaps: true },
  "dancing-script": { family: "Dancing Script", kind: "hand", file: "dancing-script", weights: [400, 700], italic: false, overlaps: true },
  syne: { family: "Syne", kind: "display", file: "syne", weights: [400, 800], italic: false, overlaps: true },
  "bricolage-grotesque": { family: "Bricolage Grotesque", kind: "display", file: "bricolage-grotesque", weights: [200, 800], italic: false, overlaps: true },
  unbounded: { family: "Unbounded", kind: "display", file: "unbounded", weights: [200, 900], italic: false, overlaps: true },
  anton: { family: "Anton", kind: "condensed", file: "anton", weights: { only: [400] }, italic: false },
  oswald: { family: "Oswald", kind: "condensed", file: "oswald", weights: [200, 700], italic: false },
  shrikhand: { family: "Shrikhand", kind: "retro", file: "shrikhand", weights: { only: [400] }, italic: false },
  limelight: { family: "Limelight", kind: "retro", file: "limelight", weights: { only: [400] }, italic: false },
} satisfies Record<string, Font>;

export type FontId = keyof typeof fonts;
export const fontIds = Object.keys(fonts) as FontId[];
/** Every font a site can use. */
export const allFonts: Font[] = Object.values(fonts);

/** The weights from 100 to 900 that a font really has. */
export function weightsOf({ weights }: Font): number[] {
  if (!Array.isArray(weights)) return weights.only;
  const [least, most] = weights;
  return [100, 200, 300, 400, 500, 600, 700, 800, 900].filter((weight) => weight >= least && weight <= most);
}

type Pairing = { label: string; heading: FontId; body: FontId; suits: string };

/** Headline and text fonts that go together. `suits` helps the AI choose one. */
export const pairings = {
  modern: { label: "Modern", heading: "geist", body: "geist", suits: "software and tools, neutral and exact" },
  editorial: { label: "Editorial", heading: "fraunces", body: "inter", suits: "writers, food and culture, warm and bookish" },
  tech: { label: "Tech", heading: "space-grotesk", body: "jetbrains-mono", suits: "developers and hardware" },
  bold: { label: "Bold", heading: "syne", body: "manrope", suits: "art, studios and events with an odd streak" },
  classic: { label: "Classic", heading: "bodoni-moda", body: "dm-sans", suits: "photography, fashion and architecture, sharp and high in contrast" },
  graceful: { label: "Graceful", heading: "cormorant", body: "jost", suits: "weddings, jewelry, perfume and hotels, light and refined" },
  romantic: { label: "Romantic", heading: "dancing-script", body: "cormorant", suits: "invitations, florists and personal notes" },
  warm: { label: "Warm", heading: "fraunces", body: "dm-sans", suits: "cafes, food, travel and small shops, soft and friendly" },
  literary: { label: "Literary", heading: "newsreader", body: "newsreader", suits: "essays, journalism and research, made for reading" },
  gallery: { label: "Gallery", heading: "instrument-serif", body: "geist", suits: "galleries, designers and quiet brands, narrow and elegant" },
  minimal: { label: "Minimal", heading: "jost", body: "jost", suits: "interiors, architecture and products with little to say, geometric and calm" },
  friendly: { label: "Friendly", heading: "bricolage-grotesque", body: "dm-sans", suits: "communities, teaching, apps for everyone" },
  future: { label: "Future", heading: "unbounded", body: "manrope", suits: "games, music, crypto and launches, wide and loud" },
  terminal: { label: "Terminal", heading: "ibm-plex-mono", body: "ibm-plex-mono", suits: "engineers, archives and technical notes, plain as a printout" },
  poster: { label: "Poster", heading: "anton", body: "inter", suits: "sport, festivals, fitness and campaigns, tall and heavy" },
  headline: { label: "Headline", heading: "oswald", body: "newsreader", suits: "news, podcasts and local business, like a front page" },
  notebook: { label: "Notebook", heading: "caveat", body: "newsreader", suits: "illustrators, diaries and crafts, written by hand" },
  groovy: { label: "Groovy", heading: "shrikhand", body: "dm-sans", suits: "records, ice cream, bars and vintage shops, seventies and fat" },
  deco: { label: "Deco", heading: "limelight", body: "jost", suits: "theatres, cocktails and cinema, twenties glamour" },
} satisfies Record<string, Pairing>;

export type PairingId = keyof typeof pairings;
/** The groups the editor shows them in go by the headline's font. */
export const pairingIds = Object.keys(pairings) as PairingId[];

/** A site's own two fonts, chosen one by one. */
export type FontMix = { heading: FontId; body: FontId };

/** The ids behind a theme's fonts, whether a pairing or a mix. */
export const mixOf = (chosen: Theme["fonts"]): FontMix => (typeof chosen === "string" ? pairings[chosen] : chosen);

/** The pairing with just these two fonts, or else the mix itself. */
export const pairingOrMix = ({ heading, body }: FontMix): Theme["fonts"] =>
  pairingIds.find((id) => pairings[id].heading === heading && pairings[id].body === body) ?? { heading, body };

export const pairOf = (theme: Theme): { heading: Font; body: Font } => {
  const { heading, body } = mixOf(theme.fonts);
  return { heading: fonts[heading], body: fonts[body] };
};

export const corners = { sharp: "0rem", soft: "0.625rem", round: "1.75rem" };

/** Accent colors the editor offers. People can also pick their own. */
export const accents = [
  { name: "Cobalt", color: "#2f4fd8" },
  { name: "Tomato", color: "#f2542d" },
  { name: "Jade", color: "#0e9f6e" },
  { name: "Violet", color: "#7b61ff" },
  { name: "Amber", color: "#e8a317" },
  { name: "Rose", color: "#e5487d" },
];

export const defaultTheme: Theme = {
  colors: { paper: "#f4f4f5", ink: "#111113", accent: "#2f4fd8" },
  fonts: "modern",
  corners: "soft",
  mode: "light",
};

// Later rules win where ranges overlap, so the small Latin file goes last. Browsers
// fetch the extended one only for letters such as ł and č.
const ranges = [
  ["latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113"],
  ["latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-201F, U+2021-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
];

export const fontsOf = (theme: Theme): Font[] => {
  const { heading, body } = pairOf(theme);
  return [...new Set<Font>([heading, body])];
};

/** The fonts that single texts ask for with a class such as `font-anton` or `md:font-anton!`. */
export const fontsInClasses = (classes: readonly string[]): Font[] =>
  fontIds.filter((id) => classes.some((name) => name.replace(/^.*:|!/g, "") === `font-${id}`)).map((id) => fonts[id]);

/** Its normal weight, which every font here has. */
const fileOf = ({ file, weights, axes = "wght" }: Font, subset: string, style: string, weight = 400) =>
  `/fonts/${file}-${subset}-${Array.isArray(weights) ? axes : weight}-${style}.woff2`;

/** The files nearly every page needs, worth loading before the CSS asks for them. */
export const fontFiles = (theme: Theme) => fontsOf(theme).map((font) => fileOf(font, "latin", "normal"));

export const fontStack = ({ family, kind }: Font) => `"${family}", ${kinds[kind].fallback}`;

/** Browsers only fetch a file once a text on the page needs it. */
export function fontFaces(list: Font[]): string {
  return list
    .flatMap((font) => {
      const { family, weights, italic } = font;
      return (Array.isArray(weights) ? [weights] : weights.only).flatMap((weight) =>
        (italic ? ["normal", "italic"] : ["normal"]).flatMap((style) =>
          ranges.map(
            ([subset, range]) =>
              `@font-face{font-family:"${family}";font-style:${style};font-weight:${Array.isArray(weight) ? weight.join(" ") : weight};font-display:swap;` +
              `src:url("${fileOf(font, subset, style, Array.isArray(weight) ? undefined : weight)}") format("woff2");unicode-range:${range}}`,
          ),
        ),
      );
    })
    .join("\n");
}

/** The CSS variables that differ from site to site. Setting them on a page restyles it at once. */
export function themeValues(theme: Theme) {
  const { colors, corners: corner, mode } = theme;
  const [page, ink] = mode === "dark" ? [colors.ink, colors.paper] : [colors.paper, colors.ink];
  const { heading, body } = pairOf(theme);
  const mix = (share: number) => `color-mix(in oklab, ${ink} ${share}%, ${page})`;

  return {
    "--color-page": page,
    "--color-surface": mix(6),
    "--color-line": mix(18),
    "--color-soft": mix(70),
    "--color-ink": ink,
    "--color-accent": colors.accent,
    "--color-on-accent": readableOn(colors.accent),
    "--font-heading": fontStack(heading),
    "--font-body": fontStack(body),
    "--radius-theme": corners[corner],
  };
}

/** Tailwind's theme for one site: only these colors, fonts and corners exist as classes. */
export function themeTokens(theme: Theme): string {
  const values = Object.entries(themeValues(theme)).map(([name, value]) => `${name}: ${value};`);
  return `@theme static {
    --color-*: initial;
    --font-*: initial;
    --radius-*: initial;
    ${values.join("\n    ")}
    --default-font-family: var(--font-body);
    --default-mono-font-family: ui-monospace, monospace;
  }
  /* Not static: only the ones a class asks for end up in the page. */
  @theme {
    ${fontIds.map((id) => `--font-${id}: ${fontStack(fonts[id])};`).join("\n    ")}
  }`;
}

/** Black or white, whichever has more contrast on a hex color. */
export const readableOn = (hex: string): string =>
  contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";

/** How far apart two hex colors are, from 1 to 21. Small text needs 4.5. */
export function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
