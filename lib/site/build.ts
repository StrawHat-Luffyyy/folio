import { z } from "zod";
import { corners, pairings, type PairingId } from "./theme";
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
    fonts: z.enum(Object.keys(pairings) as [PairingId, ...PairingId[]]),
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
  brief: brief.nullable(),
  /** How many of the brief's sections are on the page. */
  done: z.number().int().min(0),
  /** Time spent building, without the breaks in between. */
  activeMs: z.number().min(0),
});
export type Build = z.infer<typeof build>;

/** A build from the database, or null if there is none that makes sense. */
export const readBuild = (stored: unknown): Build | null => build.safeParse(stored).data ?? null;

export const isFinished = ({ brief, done }: Build) => brief !== null && done >= brief.sections.length;

/** What the server sends while it builds, one line of JSON each. */
export type BuildEvent =
  /** The page so far is saved as this revision. `css` covers everything on it. */
  | { type: "saved"; build: Build; site: Site; revision: number; css: string }
  | { type: "done" }
  | { type: "failed"; message: string };
