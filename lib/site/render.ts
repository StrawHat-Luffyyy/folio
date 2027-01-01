import { createHash } from "node:crypto";
import { withoutHidden } from "./clean";
import { compileStyles } from "./styles";
import { fontFiles } from "./theme";
import type { Site } from "./types";

/** Turns a site into a complete HTML page. It needs no JavaScript and has none. */
export async function renderPage(site: Site): Promise<string> {
  const sections = site.sections
    .filter((section) => !section.hidden)
    .map(({ id, html }) => `<section id="${escape(id)}">${withoutHidden(html)}</section>`)
    .join("\n");

  const css = (await compileStyles(site.theme, sections))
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
    "img-src 'self'",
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
