import "server-only";
import { z } from "zod";
import { putHtml, targetHtml, type Target } from "@/lib/site/ask";
import { SiteError, type Site } from "@/lib/site/types";
import { AiError, generate, timeLimit, type Job } from "./generate";
import { contentRules, htmlRules, pageSoFar, quote } from "./rules";
import { hasWords, onlyHtml, problemsWith } from "./section";

const answer = z.object({
  html: z.string().describe("The whole target with the change made. The same HTML as before if nothing should change."),
  changes: z
    .array(z.string())
    .describe("What you changed, one to four entries of a few plain words each, such as: Shortened the intro"),
  reply: z.string().describe("Empty, unless nothing was changed. Then one short sentence that says why."),
});

const instructions = (site: Site, { kind }: Target) => `You are the designer of Folio, which makes one-page websites. Someone selected one part of their page and asks for a change to it. That part is in <target>. You can only change that part.

${contentRules}

${htmlRules(site.theme)}

The change:
- Do what was asked and nothing more. Keep every word, class, link and detail that the request isn't about.
- Do it as strongly as it was asked. Huge means several times the size, and much bolder is something anyone sees at a glance. A little is one step.
- Keep data-id and hidden attributes on the elements you keep. Don't make up new ones.
- ${kind === "section" ? "The target is what's inside a section. Answer without a <section> tag around it." : "The target is one element. Answer with exactly one element that can stand in the same place, and keep its tag unless the request needs another."}
- Images that are in the target already, each an <img>, are the user's own. Keep them, with the same src, alt, width and height. You may move them within the target and change their classes, such as their size, shape and corners.
- It should still look like it belongs to the rest of the page.
- If the request is about another part of the page, needs something that isn't possible, or asks to delete the whole target, change nothing and say so in reply.
- Write changes and reply in the language of the request, in plain words without HTML or class names.`;

export type Edit = { before: string; html: string; site: Site; changes: string[]; model: string } | { note: string };

/** For both tries together. The route may take 300 seconds, and nobody waits that long for an edit. */
const LIMIT = 150_000;

/** Asks for a change to one part of the page. Everything outside the target stays as it is. */
export async function editTarget(job: Job, edit: Parameters<typeof tryEdit>[1]): Promise<Edit> {
  const limit = timeLimit(job.signal, LIMIT);
  try {
    return await tryEdit({ ...job, signal: limit.signal }, edit);
  } finally {
    limit.clear();
  }
}

async function tryEdit(
  job: Job,
  { site, target, request, direction }: { site: Site; target: Target; request: string; direction?: string },
): Promise<Edit> {
  const before = targetHtml(site, target);
  if (before === null) throw new SiteError("That part is no longer on the page.");
  const around =
    target.kind === "element" &&
    site.sections.filter(({ html }) => html.includes(`data-id="${target.id}"`));
  const prompt = [
    direction && `The page's design: ${direction}`,
    `Its sections: ${site.sections.map(({ id, name }) => `${name} (#${id})`).join(", ")}`,
    around && `The section around the target, only so you know what is next to it:\n${pageSoFar({ ...site, sections: around })}`,
    quote("target", before),
    quote("request", request),
  ]
    .filter(Boolean)
    .join("\n\n");

  const ask = async (name: string, extra = "") => {
    const { output, model } = await generate({
      job,
      name,
      tier: "fast",
      instructions: instructions(site, target),
      prompt: prompt + extra,
      schema: answer,
      timeoutMs: 60_000,
    });
    return { ...tryHtml(site, target, before, onlyHtml(output.html)), output, model };
  };

  let best = await ask(`edit_${target.kind}`);
  if (best.problems.length > 0) {
    const first = best;
    try {
      const second = await ask(
        `repair_${target.kind}`,
        `\n\nYour first try was:\n${first.output.html}\n\nIt had these problems. Do it again without them:\n${first.problems.map((problem) => `- ${problem}`).join("\n")}`,
      );
      if (second.site && (!first.site || second.problems.length <= first.problems.length)) best = second;
    } catch (error) {
      // The first try can be used, with what wasn't allowed taken out.
      if (!first.site || !(error instanceof AiError) || error.reason === "stopped") throw error;
    }
  }

  const html = best.site && targetHtml(best.site, target);
  if (!best.site || !html) throw new AiError("unusable");
  if (html === before) {
    const note = line(best.output.reply, 300);
    if (!note) throw new AiError("unusable");
    return { note };
  }
  const changes = best.output.changes.map((change) => line(change, 120)).filter(Boolean).slice(0, 6);
  return { before, html, site: best.site, changes: changes.length > 0 ? changes : ["Changed it as you asked"], model: best.model };
}

/** Puts the HTML in the page through the filter. Without a site it can't be used. */
function tryHtml(site: Site, target: Target, before: string, html: string): { site: Site | null; problems: string[] } {
  try {
    const change = putHtml(site, target, html);
    if (hasContent(before) && !hasContent(targetHtml(change.site, target) ?? "")) {
      return { site: null, problems: ["There was nothing left in it to see."] };
    }
    return { site: change.site, problems: problemsWith(html, change.removed) };
  } catch (error) {
    if (!(error instanceof SiteError)) throw error;
    return { site: null, problems: [error.message] };
  }
}

const hasContent = (html: string) => /<img\b/.test(html) || hasWords(html);
const line = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);
