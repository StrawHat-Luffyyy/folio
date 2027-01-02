import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compile } from "tailwindcss";
import { classNames } from "./clean";
import { fontFaces, fontsInClasses, fontsOf, themeTokens, type Font } from "./theme";
import type { Theme } from "./types";

// Copies of Tailwind's own files. Next.js can't import CSS as text, and its build doesn't
// ship them from node_modules in a place we can read. A test checks they match the package.
const tailwindFiles = Promise.all([
  readFile(join(process.cwd(), "lib/site/tailwind/theme.css"), "utf8"),
  readFile(join(process.cwd(), "lib/site/tailwind/preflight.css"), "utf8"),
]);

const base = `
  html { scroll-behavior: smooth; background: var(--color-page); }
  body { background: var(--color-page); color: var(--color-ink); line-height: 1.55; overflow-wrap: break-word; }
  /* One long word, often in large type. This also lets the column around it shrink. */
  a[href^="mailto:"] { overflow-wrap: anywhere; }
  /* Fonts with one weight stay as drawn, instead of being smeared to look bold. */
  h1, h2, h3, h4, h5, h6 { font-family: var(--font-heading); text-wrap: balance; font-synthesis-weight: none; }
  summary { cursor: pointer; }
  :focus-visible { outline: 2px solid var(--color-accent); outline-offset: 3px; }
  ::selection { background: var(--color-accent); color: var(--color-on-accent); }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, ::before, ::after { transition: none !important; animation: none !important; }
  }`;

/** One page's whole stylesheet: its theme and the classes its HTML uses, plus any extra ones. */
export async function compileStyles(
  theme: Theme,
  html: string,
  { classes = [], fonts }: { classes?: readonly string[]; fonts?: Font[] } = {},
): Promise<string> {
  const [defaults, preflight] = await tailwindFiles;
  const source = `
    @layer theme, base, utilities;
    @layer theme { ${defaults} }
    ${themeTokens(theme)}
    @layer base { ${preflight} ${base} html { color-scheme: ${theme.mode}; } }
    @layer utilities { @tailwind utilities; }`;
  const tailwind = await compile(source);
  const own = classNames(html);
  const needed = fonts ?? [...new Set([...fontsOf(theme), ...fontsInClasses(own)])];
  return `${fontFaces(needed)}\n${tailwind.build([...new Set([...own, ...classes])])}`;
}
