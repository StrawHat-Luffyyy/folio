import "server-only";
import type { Brief } from "@/lib/site/build";
import { insertSection } from "@/lib/site/change";
import { SiteError, type Site } from "@/lib/site/types";
import { AiError, generate, type Answer, type Job } from "./generate";
import { contentRules, htmlRules, pageSoFar, quote, taste } from "./rules";

const instructions = (site: Site) => `You are the designer of Folio, which makes one-page websites. You write one section at a time, following a brief.

${contentRules}

${htmlRules(site.theme)}

${taste}

Answer with the HTML of this one section and nothing else: no explanation, no Markdown, no <section> tag around it. Write one outer element. Make it finished and generous, never a sketch. Only the first section has an h1.`;

const describe = ({ id, name, purpose, layout }: Brief["sections"][number]) =>
  `${name} (#${id})\n  Says: ${purpose}\n  Layout: ${layout}`;

/** Writes one section of the brief and puts it at the end of the page. */
export async function addSection(
  job: Job,
  { site, prompt, brief, index }: { site: Site; prompt: string; brief: Brief; index: number },
): Promise<{ site: Site; model: string; isFallback: boolean }> {
  const section = brief.sections[index];
  const request = [
    quote("request", prompt),
    `Audience: ${brief.audience}\nDirection: ${brief.direction}`,
    `All sections, in order:\n${brief.sections.map(describe).join("\n")}`,
    site.sections.length > 0 &&
      `The page so far. Match its type sizes, spacing and details, and don't repeat its layouts or its content:\n${pageSoFar(site)}`,
    `Now write section ${index + 1} of ${brief.sections.length}: ${describe(section)}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const ask = (name: string, extra = "") =>
    generate({ job, name, tier: "fast", instructions: instructions(site), prompt: request + extra });

  const first = await ask("build_section");
  const draft = tryHtml(site, section, first.output);
  if (draft.site && draft.problems.length === 0) return result(draft.site, first);

  const problems = draft.problems.map((problem) => `- ${problem}`).join("\n");
  try {
    const second = await ask(
      "repair_section",
      `\n\nYour first try was:\n${first.output}\n\nIt had these problems. Write the whole section again without them:\n${problems}`,
    );
    const repaired = tryHtml(site, section, second.output);
    const isBetter = repaired.site && (!draft.site || repaired.problems.length <= draft.problems.length);
    if (isBetter && repaired.site) return result(repaired.site, second);
  } catch (error) {
    // The first try can be shown, with what wasn't allowed taken out.
    if (!draft.site || !(error instanceof AiError) || error.reason === "stopped") throw error;
  }
  if (!draft.site) throw new AiError("unusable");
  return result(draft.site, first);
}

const result = (site: Site, { model, isFallback }: Answer<string>) => ({ site, model, isFallback });

/** Puts the HTML through the filter. Without a site there is nothing worth showing. */
function tryHtml(site: Site, { id, name }: { id: string; name: string }, answer: string): { site: Site | null; problems: string[] } {
  const html = onlyHtml(answer);
  try {
    const change = insertSection(site, { id, name, html });
    const added = change.site.sections[change.site.sections.length - 1].html;
    if (!hasWords(added)) {
      return { site: null, problems: ["There was no text left in it."] };
    }
    return { site: change.site, problems: problemsWith(html, change.removed) };
  } catch (error) {
    if (!(error instanceof SiteError)) throw error;
    return { site: null, problems: [error.message] };
  }
}

/** Entities such as `&nbsp;` have letters but show none. */
export const hasWords = (html: string) => /[\p{L}\p{N}]/u.test(html.replace(/<[^>]*>|&#?\w+;/g, ""));

/** Tailwind's own colors. Our theme doesn't have them, so they do nothing. */
const foreignColor =
  /[\s"':](?:bg|text|border|decoration|ring|divide|outline|from|via|to)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)\b/;

/** What is worth asking for a better version. */
export function problemsWith(html: string, removed: string[]): string[] {
  const problems = removed
    // Losing a tag or an image leaves a hole. Losing a class or an attribute hardly shows.
    .filter((item) => item.startsWith("<") || /^(an )?image/.test(item))
    .map((item) => `This isn't allowed and was removed: ${item}`);
  if (foreignColor.test(html)) problems.push("It used colors that aren't in the theme, so they don't show.");
  return problems;
}

/** Models like to wrap code in a Markdown fence, whatever they're told. */
export const onlyHtml = (answer: string) =>
  answer.match(/^\s*```[a-z]*\n([\s\S]*?)\n?```\s*$/i)?.[1] ?? answer.trim();
