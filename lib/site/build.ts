import { z } from "zod";
import { templateIds } from "./templates/list";
import { corners, fontIds, pairingIds } from "./theme";
import type { Site, Theme } from "./types";

/* What a build is, for the server that runs it and the editor that shows it. */

/** Models can't count characters, and asking again costs a request. So text that runs over is cut. */
const text = (max: number) => z.string().trim().min(1).overwrite((words) => shorten(words, max));

function shorten(words: string, max: number): string {
  if (words.length <= max) return words;
  const cut = words.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** What the model is asked for first. Our own functions check it again when it's applied. */
export const briefAnswer = z.object({
  audience: text(300).describe("Who will open this page and what they want from it. One sentence."),
  direction: text(600).describe("The visual idea in two or three sentences: layout, rhythm, type and mood."),
  title: text(120).describe("The page title, such as a name and what they do"),
  description: text(300).describe("One sentence for search results"),
  theme: z.object({
    paper: color.describe("The light color, as hex"),
    ink: color.describe("The dark color, as hex"),
    accent: color.describe("One accent color, as hex"),
    mode: z.enum(["light", "dark"]).describe("light: ink on paper. dark: paper on ink."),
    fonts: z.enum(pairingIds),
    corners: z.enum(Object.keys(corners) as [Theme["corners"], ...Theme["corners"][]]),
  }),
  sections: z
    .array(
      z.object({
        name: text(40).describe("One or two plain words, such as Work"),
        purpose: text(400).describe("What it says, and which facts from the request it uses"),
        layout: text(400).describe("How it is laid out, and how that differs from the sections next to it"),
      }),
    )
    .min(4)
    .max(8),
});
export type BriefAnswer = z.infer<typeof briefAnswer>;

/** The ways a section can be drawn in the first sketch. */
const shape = z.enum(["opening", "text", "cards", "list", "columns", "closing"]);
export type Shape = z.infer<typeof shape>;

/** What a fast model is asked for meanwhile, to show until the brief is there. */
export const sketchAnswer = briefAnswer.pick({ title: true, theme: true }).extend({
  sections: z
    .array(z.object({ name: briefAnswer.shape.sections.element.shape.name, shape: shape.describe("How it is laid out") }))
    .min(3)
    .max(8),
});

const brief = briefAnswer
  .pick({ audience: true, direction: true })
  .extend({
    sections: z.array(z.object({ id: z.string(), name: z.string(), purpose: z.string(), layout: z.string() })),
  });
export type Brief = z.infer<typeof brief>;

const build = z.object({
  /** The AI request it counts as. Continuing finishes the same one. */
  requestId: z.string(),
  prompt: z.string(),
  /** The template whose design it uses. The AI then only writes the words. */
  template: z.enum(templateIds).optional(),
  brief: brief.nullable(),
  /** How many of the brief's sections are on the page. */
  done: z.number().int().min(0),
  /** Whether another model than the first choice wrote any of it. Older builds don't say. */
  usedFallback: z.boolean().optional(),
  /** Time spent building, without the breaks in between. */
  activeMs: z.number().min(0),
});
export type Build = z.infer<typeof build>;

/** A build from the database, or null if there is none that makes sense. */
export const readBuild = (stored: unknown): Build | null => build.safeParse(stored).data ?? null;

export const isFinished = ({ brief, done }: Build) => brief !== null && done >= brief.sections.length;

const theme: z.ZodType<Theme> = z.object({
  colors: z.object({ paper: z.string(), ink: z.string(), accent: z.string() }),
  fonts: z.union([z.enum(pairingIds), z.object({ heading: z.enum(fontIds), body: z.enum(fontIds) })]),
  corners: briefAnswer.shape.theme.shape.corners,
  mode: z.enum(["light", "dark"]),
});
const site: z.ZodType<Site> = z.object({
  theme,
  info: z.object({ title: z.string(), description: z.string() }),
  sections: z.array(z.object({ id: z.string(), name: z.string(), hidden: z.boolean(), html: z.string() })),
});
/** The page as it is saved, and its revision. `css` covers everything on it. */
const page = z.object({ build, site, revision: z.number().int(), css: z.string() });

const sketch = sketchAnswer.extend({ theme });
export type Sketch = z.infer<typeof sketch>;

/** What the server sends while it builds, one line of JSON each. */
export const buildEvent = z.discriminatedUnion("type", [
  /** What is saved already, before it carries on. The editor may have missed the end of the last try. */
  page.extend({ type: z.literal("resumed"), past: z.array(site) }),
  /** Something to look at until the brief is saved. It isn't saved itself. */
  z.object({ type: z.literal("sketch"), sketch }),
  /** One more step is saved. */
  page.extend({ type: z.literal("saved") }),
  /** `used` is how many AI edits that makes this month. */
  z.object({ type: z.literal("done"), used: z.number().int() }),
  /** There are no AI edits left on that plan, and no model was asked. */
  z.object({ type: z.literal("limit"), plan: z.enum(["free", "pro"]), used: z.number().int() }),
  /** `isBehind` if another build of this site is still saving. */
  z.object({ type: z.literal("failed"), message: z.string(), isBehind: z.boolean().optional() }),
]);
export type BuildEvent = z.infer<typeof buildEvent>;
