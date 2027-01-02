import { createHash } from "node:crypto";
import { withoutHidden } from "./clean";
import { counterScript } from "./counter";
import { addedImageClasses } from "./edit";
import { uploadsUrl } from "./image";
import { compileStyles } from "./styles";
import { textClasses } from "./text";
import { allFonts, fontFiles, type Font } from "./theme";
import type { Section, Site } from "./types";

/** Where a page is live, for what only visitors get. */
export type Live = {
  siteId: string;
  /** Its full address. */
  url: string;
  /** The full address of the image that goes with a shared link. */
  card: string;
  /** Where its badge links to. Without one, it has no badge. */
  badge?: string;
};

/**
 * Turns a site into a complete HTML page. It needs no JavaScript and has none, except that a live one
 * counts its views.
 */
export async function renderPage(site: Site, live?: Live): Promise<string> {
  const sections = join(site.sections, withoutHidden);
  return shell(site, sections, (await compileStyles(site.theme, sections)) + (live?.badge ? badgeStyles : ""), live);
}

/**
 * The page inside the editor. Its CSS already covers every theme and every button for text and images, so
 * hand edits need no server. Hidden elements are in it, hidden sections only in its CSS. So are
 * the earlier versions in `past`, because Undo can bring back a section that's gone by now.
 */
export async function renderCanvas(site: Site, past: Site[] = []): Promise<string> {
  return shell(site, join(site.sections), (await canvasCss(site, past, allFonts)) + canvasStyles);
}

/** The CSS for an open canvas after the AI wrote something new. The fonts are in the page already. */
export function canvasCss(site: Site, past: Site[] = [], fonts: Font[] = []): Promise<string> {
  const html = new Set([site, ...past].flatMap(({ sections }) => sections.map((s) => s.html)));
  return compileStyles(site.theme, [...html].join("\n"), { classes: [...textClasses, ...addedImageClasses], fonts });
}

const canvasStyles = `
  body { touch-action: manipulation; }
  [data-editing] [data-id] { cursor: pointer; }
  [data-editing] [contenteditable] { cursor: text; white-space: pre-wrap; outline: none; }`;

/**
 * Outside the theme's layers, so nothing the page brings along can restyle it. The page's own content stays below
 * the badge, and its margins can't pull the badge away.
 */
const badgeStyles = `
  main { display: flow-root; isolation: isolate; }
  .folio-badge { position: relative; z-index: 1; background: var(--color-page); display: flex; justify-content: center; padding: 1.5rem 1.25rem; font: 500 0.8125rem/1.25rem var(--font-body); }
  .folio-badge a { padding: 0.6875rem 1.125rem; border: 1px solid color-mix(in srgb, var(--color-ink) 24%, transparent); border-radius: 99rem; color: var(--color-ink); text-decoration: none; }
  .folio-badge a:hover { border-color: var(--color-ink); }`;

const join = (sections: Section[], prepare = (html: string) => html) =>
  sections
    .filter((section) => !section.hidden)
    .map(({ id, html }) => `<section id="${escape(id)}">${prepare(html)}</section>`)
    .join("\n");

function shell(site: Site, sections: string, styles: string, live?: Live): string {
  const css = styles
    // Browsers turn Windows line endings into plain ones before they check the hash.
    .replace(/\r\n?/g, "\n")
    // Nothing in the CSS may close the style tag. In CSS, `<\/` means the same as `</`.
    .replaceAll("</", "<\\/");

  const { title, description } = site.info;
  const script = live && counterScript(live.siteId);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy(css, script)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
${description && `<meta name="description" content="${escape(description)}">`}
${live ? shareTags(site, live) : ""}
${fontFiles(site.theme)
  .map((file) => `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>`)
  .join("\n")}
<style>${css}</style>
</head>
<body>
<main>
${sections}
</main>
${live?.badge ? `<footer class="folio-badge"><a href="${escape(live.badge)}">Made with Folio</a></footer>` : ""}
${script ? `<script>${script}</script>` : ""}
</body>
</html>`;
}

/** What LinkedIn, chat apps and search engines read. */
function shareTags({ info: { title, description } }: Site, { url, card }: Live): string {
  const tags = {
    "og:type": "website",
    "og:url": url,
    "og:title": title,
    "og:description": description,
    "og:image": card,
    "og:image:width": "1200",
    "og:image:height": "630",
    "og:image:alt": title,
  };
  return [
    `<link rel="canonical" href="${escape(url)}">`,
    ...Object.entries(tags).map(([name, value]) => value && `<meta property="${name}" content="${escape(value)}">`),
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n");
}

/** The second lock. If something got past the filter, the browser still refuses to run or load it. */
function policy(css: string, script?: string): string {
  const hash = (text: string) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
  return [
    "default-src 'none'",
    `img-src ${["'self'", uploadsUrl()].filter(Boolean).join(" ")}`,
    "font-src 'self'",
    `style-src ${hash(css)}`,
    // Only that exact script, and it can only reach us.
    ...(script ? [`script-src ${hash(script)}`, "connect-src 'self'"] : []),
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escape = (text: string) => text.replace(/[&<>"']/g, (char) => entities[char]);
