import type { Theme } from "./types";

export type Font = { family: string; file: string; weights: string; italic: boolean; fallback: string };

const sans = "system-ui, sans-serif";

/** Hosted in public/fonts, with their licenses. */
const fonts = {
  geist: { family: "Geist", file: "geist", weights: "100 900", italic: true, fallback: sans },
  fraunces: { family: "Fraunces", file: "fraunces", weights: "100 900", italic: true, fallback: "Georgia, serif" },
  inter: { family: "Inter", file: "inter", weights: "100 900", italic: true, fallback: sans },
  spaceGrotesk: { family: "Space Grotesk", file: "space-grotesk", weights: "300 700", italic: false, fallback: sans },
  jetbrainsMono: { family: "JetBrains Mono", file: "jetbrains-mono", weights: "100 800", italic: true, fallback: "ui-monospace, monospace" },
  syne: { family: "Syne", file: "syne", weights: "400 800", italic: false, fallback: sans },
  manrope: { family: "Manrope", file: "manrope", weights: "200 800", italic: false, fallback: sans },
} satisfies Record<string, Font>;

/** Every font a site can use. */
export const allFonts: Font[] = Object.values(fonts);

/** Headline and text fonts that go together. */
export const pairings = {
  modern: { label: "Modern", heading: fonts.geist, body: fonts.geist },
  editorial: { label: "Editorial", heading: fonts.fraunces, body: fonts.inter },
  tech: { label: "Tech", heading: fonts.spaceGrotesk, body: fonts.jetbrainsMono },
  bold: { label: "Bold", heading: fonts.syne, body: fonts.manrope },
} satisfies Record<string, { label: string; heading: Font; body: Font }>;

export type PairingId = keyof typeof pairings;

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
  const { heading, body } = pairings[theme.fonts];
  return [...new Set<Font>([heading, body])];
};

/** The files nearly every page needs, worth loading before the CSS asks for them. */
export const fontFiles = (theme: Theme) =>
  fontsOf(theme).map(({ file }) => `/fonts/${file}-latin-wght-normal.woff2`);

export const fontStack = ({ family, fallback }: Font) => `"${family}", ${fallback}`;

export function fontFaces(list: Font[]): string {
  return list
    .flatMap(({ family, file, weights, italic }) =>
      (italic ? ["normal", "italic"] : ["normal"]).flatMap((style) =>
        ranges.map(
          ([subset, range]) =>
            `@font-face{font-family:"${family}";font-style:${style};font-weight:${weights};font-display:swap;` +
            `src:url("/fonts/${file}-${subset}-wght-${style}.woff2") format("woff2");unicode-range:${range}}`,
        ),
      ),
    )
    .join("\n");
}

/** The CSS variables that differ from site to site. Setting them on a page restyles it at once. */
export function themeValues({ colors, fonts: pairing, corners: corner, mode }: Theme) {
  const [page, ink] = mode === "dark" ? [colors.ink, colors.paper] : [colors.paper, colors.ink];
  const { heading, body } = pairings[pairing];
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
