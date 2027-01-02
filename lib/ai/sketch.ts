import "server-only";
import { sketchAnswer, type Sketch } from "@/lib/site/build";
import { readableTheme } from "./brief";
import { generate, type Job } from "./generate";
import { contentRules, quote } from "./rules";

const instructions = `You work at Folio, which makes one-page websites. While the art director reads a request, you draw a quick first sketch of the page, so that the person can already see something.

${contentRules}

The sketch:
- The first section is the opening, and the last one closes the page with a way to get in touch. Choose 4 to 6, only ones the request has something to say in.
- Choose colors for this subject. paper is a light color and ink a dark one, far apart.`;

/** A rough layout in a second or two, to look at until the brief is there. Nothing is built from it. */
export async function askForSketch(job: Job, prompt: string): Promise<Sketch> {
  const { output } = await generate({
    job,
    name: "build_sketch",
    tier: "sketch",
    instructions,
    prompt: `${quote("request", prompt)}\n\nNow sketch the page.`,
    schema: sketchAnswer,
    timeoutMs: 15_000,
  });
  return { ...output, theme: readableTheme(output.theme) };
}
