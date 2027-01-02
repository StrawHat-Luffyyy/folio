import { z } from "zod";
import { replaceSection, updateElement, type Change } from "./change";
import { changedElement, labelOf } from "./clean";
import type { Site } from "./types";

/*
 * A chat edit, for the server that asks the AI and the editor that applies its answer. An edit has
 * one target, and both put new HTML there with the same functions as any other change.
 */

export const targetShape = z.object({ kind: z.enum(["section", "element"]), id: z.string().min(1).max(100) });
export type Target = z.infer<typeof targetShape>;

/** In characters. Enough for a new bio to paste in. */
export const MAX_REQUEST = 2000;

/**
 * What the server answers. `before` is the target the AI worked on, `used` how many AI edits that makes
 * this month, `note` why it changed nothing and `problem` what went wrong. With `limit` there are none
 * left on that plan, and no model was asked.
 */
export const editAnswer = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("changed"),
    before: z.string(),
    html: z.string(),
    changes: z.array(z.string()),
    model: z.string(),
    css: z.string(),
    used: z.number().int(),
  }),
  z.object({ status: z.literal("limit"), plan: z.enum(["free", "pro"]), used: z.number().int() }),
  z.object({ status: z.literal("note"), note: z.string() }),
  z.object({ status: z.literal("problem"), problem: z.string() }),
]);
export type EditAnswer = z.infer<typeof editAnswer>;

/** The target's HTML, or null if it's no longer on the page. */
export function targetHtml(site: Site, { kind, id }: Target): string | null {
  if (kind === "section") return site.sections.find((section) => section.id === id)?.html ?? null;
  const section = site.sections.find(({ html }) => html.includes(`data-id="${id}"`));
  return section ? changedElement(section.html, id, {}) : null;
}

export const putHtml = (site: Site, { kind, id }: Target, html: string): Change =>
  kind === "section" ? replaceSection(site, id, { html }) : updateElement(site, id, html);

/** What to call the target: the section's name or a few words of the element. */
export function targetLabel(site: Site, target: Target): string | null {
  if (target.kind === "section") return site.sections.find(({ id }) => id === target.id)?.name ?? null;
  const html = targetHtml(site, target);
  return html === null ? null : labelOf(html);
}

export type EditState = "applied" | "undone" | "changed-since";

/**
 * Where a chat edit stands. It reads the page and not a flag, so the editor's own Undo counts too.
 * Undo is offered while the earlier version is still one of the undo steps.
 */
export function editState(
  { site, past }: { site: Site; past: Site[] },
  { target, before, after }: { target: Target; before: string; after: string },
): EditState {
  const now = targetHtml(site, target);
  if (now === before) return "undone";
  if (now !== after) return "changed-since";
  return past.some((step) => targetHtml(step, target) === before) ? "applied" : "changed-since";
}
