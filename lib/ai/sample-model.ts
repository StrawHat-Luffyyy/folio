import "server-only";
import { setTimeout as sleep } from "node:timers/promises";
import type { LanguageModel } from "ai";
import { samplePortfolio } from "@/lib/site/sample";

/*
 * A stand-in for a model, for working on everything around the AI without using up its limits. Its
 * answers go through the same checks, filter and saves as real ones. Only for development.
 */

type Model = Extract<LanguageModel, { specificationVersion: "v4" }>;

const { theme, info, sections } = samplePortfolio;

const brief = {
  audience: "People who hire frontend engineers.",
  direction: "Sample content, not written by AI. Big type on a quiet page, with one band of color at the end.",
  ...info,
  theme: { ...theme.colors, mode: theme.mode, fonts: theme.fonts, corners: theme.corners },
  sections: sections.map(({ name }) => ({ name, purpose: `The sample's ${name}`, layout: "As in the sample" })),
};

const sketch = {
  title: info.title,
  theme: brief.theme,
  sections: sections.map(({ name }, i) => ({
    name,
    shape: i === 0 ? "opening" : i === sections.length - 1 ? "closing" : ["list", "text", "cards"][i % 3],
  })),
};

/** Slants the target, or straightens it again. */
function edit(target: string) {
  const [tag] = target.match(/^<[^>]*>/) ?? [""];
  const changed = /\bitalic\b/.test(tag)
    ? tag.replace(/\bitalic ?/, "")
    : tag.includes(' class="')
      ? tag.replace(' class="', ' class="italic ')
      : tag.replace(/^<[a-z0-9]+/, '$& class="italic"');
  const html = changed + target.slice(tag.length);
  return { html, changes: ["Sample change: switched italics"], reply: "" };
}

function answer(prompt: string): string {
  // What someone wrote can look like one of our own lines.
  const ours = prompt.replace(/<request>\n[\s\S]*?\n<\/request>/g, "");
  const target = ours.match(/<target>\n([\s\S]*?)\n<\/target>/);
  if (target) return JSON.stringify(edit(target[1].trim()));
  if (/^Now sketch the page/m.test(ours)) return JSON.stringify(sketch);
  const number = Number(ours.match(/^Now write section (\d+) of/m)?.[1] ?? 0);
  if (number < 1) return JSON.stringify(brief);
  // A page that a real model began can have more sections than the sample.
  return sections[(number - 1) % sections.length].html.replace(/ data-id="[a-z0-9]+"/g, "");
}

export const sampleModel: Model = {
  specificationVersion: "v4",
  provider: "sample",
  modelId: "sample",
  supportedUrls: {},
  async doGenerate({ prompt, abortSignal }) {
    const words = prompt.flatMap(({ role, content }) =>
      role === "user" ? content.map((part) => (part.type === "text" ? part.text : "")) : [],
    );
    const text = answer(words.join("\n"));
    // A real brief takes longest too, which is what the sketch is for.
    await sleep(text === JSON.stringify(brief) ? 6000 : 1200, undefined, { signal: abortSignal });
    return {
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 0, text: 0, reasoning: 0 },
      },
      warnings: [],
    };
  },
  doStream() {
    throw new Error("Folio doesn't stream from models.");
  },
};
