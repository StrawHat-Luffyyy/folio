import { createHash } from "node:crypto";
import { withoutHidden } from "./clean";
import { addedImageClasses } from "./edit";
import { uploadsUrl } from "./image";
import { compileStyles } from "./styles";
import { textClasses } from "./text";
import { allFonts, fontFiles, type Font } from "./theme";
import type { Section, Site } from "./types";

/** Turns a site into a complete HTML page. It needs no JavaScript and has none. */
export async function renderPage(site: Site): Promise<string> {
  const sections = join(site.sections, withoutHidden);
  return shell(site, sections, await compileStyles(site.theme, sections));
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

const join = (sections: Section[], prepare = (html: string) => html) =>
  sections
    .filter((section) => !section.hidden)
    .map(({ id, html }) => `<section id="${escape(id)}">${prepare(html)}</section>`)
    .join("\n");

function shell(site: Site, sections: string, styles: string): string {
  const css = styles
    // Browsers turn Windows line endings into plain ones before they check the hash.
    .replace(/\r\n?/g, "\n")
    // Nothing in the CSS may close the style tag. In CSS, `<\/` means the same as `</`.
    .replaceAll("</", "<\\/");

  const { title, description } = site.info;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy(css)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
${description && `<meta name="description" content="${escape(description)}">`}
${fontFiles(site.theme)
  .map((file) => `<link rel="preload" href="${file}" as="font" type="font/woff2" crossorigin>`)
  .join("\n")}
<style>${css}</style>
</head>
<body>
<main>
${sections}
</main>
</body>
</html>`;
}

/** The second lock. If something got past the filter, the browser still refuses to run or load it. */
function policy(css: string): string {
  const hash = createHash("sha256").update(css).digest("base64");
  return [
    "default-src 'none'",
    `img-src ${["'self'", uploadsUrl()].filter(Boolean).join(" ")}`,
    "font-src 'self'",
    `style-src 'sha256-${hash}'`,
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
