import { cleanHtml, elementIds, replaceElement } from "./clean";
import { corners, defaultTheme, fontIds, pairingIds, pairingOrMix } from "./theme";
import { SiteError, type PageInfo, type Section, type Site, type Theme } from "./types";

/*
 * The only way to change a site. The editor, the AI, templates and undo all use these.
 * Each returns a new site and leaves the one it was given alone. What they're given can
 * come from a browser or a model, so the types are checked again while running.
 */

/** `removed` lists what the filter took out, in words. */
export type Change = { site: Site; removed: string[] };

/** `id` is one it was promised, such as in a menu. It gets another if that is taken. */
export type NewSection = { name: string; html: string; id?: string };
export type ThemeChange = Partial<Omit<Theme, "colors">> & { colors?: Partial<Theme["colors"]> };

const MAX_SECTIONS = 40;
/** A whole page, in bytes of JSON. Twenty undo steps of this size still fit in one save. */
const MAX_SIZE = 150_000;
/** What `freeId` makes. */
const SECTION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createSite({
  theme = {},
  info = {},
  sections = [],
}: {
  theme?: ThemeChange;
  info?: Partial<PageInfo>;
  sections?: NewSection[];
} = {}): Change {
  let site: Site = {
    theme: defaultTheme,
    info: { title: "Untitled", description: "" },
    sections: [],
  };
  site = setTheme(site, theme).site;
  site = setPageInfo(site, info).site;

  const removed = new Set<string>();
  for (const section of sections) {
    const change = insertSection(site, section);
    site = change.site;
    change.removed.forEach((item) => removed.add(item));
  }
  return { site, removed: [...removed] };
}

export function setTheme(site: Site, change: ThemeChange): Change {
  const now = site.theme;
  const { paper, ink, accent } = { ...now.colors, ...change.colors };
  const theme: Theme = {
    colors: { paper: hex(paper), ink: hex(ink), accent: hex(accent) },
    fonts: fontChoice(change.fonts ?? now.fonts),
    corners: oneOf(change.corners ?? now.corners, Object.keys(corners) as Theme["corners"][], "corner style"),
    mode: oneOf(change.mode ?? now.mode, ["light", "dark"], "mode"),
  };
  return done({ ...site, theme });
}

export function setPageInfo(site: Site, change: Partial<PageInfo>): Change {
  const { title, description } = { ...site.info, ...change };
  return done({
    ...site,
    info: {
      title: text(title, "page title", 120),
      description: text(description, "description", 300, true),
    },
  });
}

/** Adds a section at a position, or at the end. Duplicating is inserting a copy. */
export function insertSection(
  site: Site,
  { name, html, id }: NewSection,
  position = site.sections.length,
): Change {
  if (site.sections.length >= MAX_SECTIONS) {
    throw new SiteError(`A page can have up to ${MAX_SECTIONS} sections.`);
  }
  const label = text(name, "section name", 60);
  const cleaned = cleanHtml(html, { taken: site.sections.flatMap((s) => elementIds(s.html)) });
  const section = { id: isFree(site, id) ? id : freeId(site, label), name: label, hidden: false, html: cleaned.html };
  const sections = site.sections.toSpliced(place(position), 0, section);
  return { site: { ...site, sections }, removed: cleaned.removed };
}

/** New content for a section. Its id stays, so links to it keep working. */
export function replaceSection(site: Site, id: string, { name, html }: Partial<NewSection>): Change {
  const section = find(site, id);
  const others = site.sections.filter((s) => s !== section);
  const cleaned = cleanHtml(html ?? section.html, {
    taken: others.flatMap((s) => elementIds(s.html)),
  });
  const next = {
    ...section,
    name: text(name ?? section.name, "section name", 60),
    html: cleaned.html,
  };
  return { site: swap(site, section, next), removed: cleaned.removed };
}

/** Moves a section so that it ends up at this position, counted from 0. */
export function moveSection(site: Site, id: string, position: number): Change {
  const section = find(site, id);
  const others = site.sections.filter((s) => s !== section);
  return done({ ...site, sections: others.toSpliced(place(position), 0, section) });
}

export function setSectionHidden(site: Site, id: string, hidden: boolean): Change {
  if (typeof hidden !== "boolean") throw new SiteError("Hidden has to be true or false.");
  const section = find(site, id);
  return done(swap(site, section, { ...section, hidden }));
}

export function deleteSection(site: Site, id: string): Change {
  const section = find(site, id);
  return done({ ...site, sections: site.sections.filter((s) => s !== section) });
}

/**
 * Swaps one element, found by its `data-id`, for new HTML. It keeps the id. Text, links,
 * images, alignment and hiding (the `hidden` attribute) are all changed this way.
 */
export function updateElement(site: Site, elementId: string, html: string): Change {
  for (const section of site.sections) {
    const taken = site.sections.flatMap((s) => (s === section ? [] : elementIds(s.html)));
    const change = replaceElement(section.html, elementId, html, taken);
    if (change) {
      return {
        site: swap(site, section, { ...section, html: change.html }),
        removed: change.removed,
      };
    }
  }
  throw new SiteError("That element is no longer on the page.");
}

/**
 * Takes in a whole site, such as one to save or to go back to. Everything in it is checked and
 * cleaned again, because it can come from a browser. Ids, names and hidden flags stay.
 */
export function restoreSite(earlier: Site): Change {
  if (!earlier || !Array.isArray(earlier.sections)) throw new SiteError("That isn't a saved site.");
  if (earlier.sections.length > MAX_SECTIONS) {
    throw new SiteError(`A page can have up to ${MAX_SECTIONS} sections.`);
  }
  const { site } = createSite({ theme: earlier.theme ?? {}, info: earlier.info ?? {} });
  const removed = new Set<string>();
  const taken: string[] = [];
  const sections: Section[] = [];

  for (const section of earlier.sections) {
    const { id, name, hidden, html } = section ?? {};
    if (typeof id !== "string" || !SECTION_ID.test(id) || sections.some((s) => s.id === id)) {
      throw new SiteError("Every section needs its own id, written like selected-work.");
    }
    if (typeof hidden !== "boolean") throw new SiteError("Hidden has to be true or false.");
    const cleaned = cleanHtml(html, { taken });
    cleaned.removed.forEach((item) => removed.add(item));
    taken.push(...elementIds(cleaned.html));
    sections.push({ id, name: text(name, "section name", 60), hidden, html: cleaned.html });
  }
  return { site: checkSize({ ...site, sections }), removed: [...removed] };
}

/** Returns the site if it's small enough to save. */
export function checkSize(site: Site): Site {
  if (new TextEncoder().encode(JSON.stringify(site)).length > MAX_SIZE) {
    throw new SiteError("That makes the page too big to save. Remove something first.");
  }
  return site;
}

const done = (site: Site): Change => ({ site, removed: [] });

const swap = (site: Site, old: Section, next: Section): Site => ({
  ...site,
  sections: site.sections.map((s) => (s === old ? next : s)),
});

function find(site: Site, id: string): Section {
  const section = site.sections.find((s) => s.id === id);
  if (!section) throw new SiteError("That section is no longer on the page.");
  return section;
}

/** `Selected work` becomes `selected-work`, or `selected-work-2` if that's taken. */
const isFree = (site: Site, id?: string): id is string =>
  id !== undefined && SECTION_ID.test(id) && !site.sections.some((section) => section.id === id);

function freeId(site: Site, name: string): string {
  const slug =
    name
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
      .replace(/^-|-$/g, "") || "section";
  let id = slug;
  for (let n = 2; site.sections.some((s) => s.id === id); n++) id = `${slug}-${n}`;
  return id;
}

function place(position: number): number {
  if (!Number.isInteger(position) || position < 0) {
    throw new SiteError("A section's position has to be a whole number from 0.");
  }
  return position;
}

function hex(value: unknown): string {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new SiteError("Colors are written like #2f4fd8.");
  }
  return value.toLowerCase();
}

function fontChoice(value: unknown): Theme["fonts"] {
  if (typeof value !== "object" || value === null) return oneOf(value, pairingIds, "font pairing");
  const { heading, body } = value as Record<string, unknown>;
  return pairingOrMix({ heading: oneOf(heading, fontIds, "headline font"), body: oneOf(body, fontIds, "text font") });
}

function oneOf<T extends string>(value: unknown, options: readonly T[], what: string): T {
  const match = options.find((option) => option === value);
  if (!match) throw new SiteError(`Unknown ${what}. Choose one of: ${options.join(", ")}.`);
  return match;
}

function text(value: unknown, what: string, max: number, canBeEmpty = false): string {
  if (typeof value !== "string") throw new SiteError(`The ${what} has to be text.`);
  const line = value.replace(/\s+/g, " ").trim();
  if (!line && !canBeEmpty) throw new SiteError(`The ${what} can't be empty.`);
  if (line.length > max) throw new SiteError(`The ${what} can have up to ${max} characters.`);
  return line;
}
