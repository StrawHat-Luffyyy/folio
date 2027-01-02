import {
  insertSection,
  moveSection,
  replaceSection,
  setSectionHidden,
  updateElement,
  type Change,
} from "./change";
import {
  attribute,
  changedElement,
  elementIds,
  elements,
  foldNames,
  parse,
  renameFolds,
  safeLink,
  type ElementChange,
} from "./clean";
import type { UploadedImage } from "./image";
import { SiteError, type Site } from "./types";

/* What the toolbar's buttons mean, in terms of the functions in change.ts. */

/*
 * The toolbar's styles go on top of an element's own classes and win with `!`. The design's
 * classes, including the ones for other screen sizes, stay as they were underneath.
 */
const switches = {
  bold: { on: "font-bold!", off: "font-normal!" },
  italic: { on: "italic!", off: "not-italic!" },
} as const;
const aligned = { left: "text-left!", center: "text-center!", right: "text-right!" } as const;

export type Switch = keyof typeof switches;
export type Align = keyof typeof aligned;

function changeElement(site: Site, id: string, change: ElementChange): Change {
  for (const { html } of site.sections) {
    const next = changedElement(html, id, change);
    if (next !== null) return updateElement(site, id, next);
  }
  throw new SiteError("That element is no longer on the page.");
}

/** Changes the list of an element's classes. */
export const changeClasses = (site: Site, id: string, edit: (classes: string[]) => string[]): Change =>
  changeElement(site, id, { attributes: { class: (now) => edit(now?.split(" ") ?? []).join(" ") || null } });

/** The weights the Text tab sets. Bold takes their place. */
const handWeight = /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)!$/;

/** Whether a class is one that `toggleStyle` takes off. */
export const isSwitchClass = (name: string): boolean =>
  handWeight.test(name) || Object.values(switches).some(({ on, off }) => name === on || name === off);

/**
 * `isOn` is how the element looks now. Its own classes may already make it bold. `isOnAsDesigned` is
 * how it looks without ours, which the Text tab can have set to what the design does anyway.
 */
export function toggleStyle(site: Site, id: string, style: Switch, isOn: boolean, isOnAsDesigned = !isOn): Change {
  const { on, off } = switches[style];
  return changeClasses(site, id, (classes) => {
    const own = classes.filter((name) => name !== on && name !== off && !(style === "bold" && handWeight.test(name)));
    // Taking our own class off is enough to go back.
    return classes.includes(isOn ? on : off) && isOnAsDesigned !== isOn ? own : [...own, isOn ? off : on];
  });
}

export function setAlign(site: Site, id: string, align: Align): Change {
  const ours: string[] = Object.values(aligned);
  return changeClasses(site, id, (classes) => [...classes.filter((name) => !ours.includes(name)), aligned[align]]);
}

export function setElementHidden(site: Site, id: string, hidden: boolean): Change {
  return changeElement(site, id, { attributes: { hidden: () => (hidden ? "" : null) } });
}

export function setLink(site: Site, id: string, link: string): Change {
  return changeElement(site, id, { attributes: { href: () => link } });
}

export function setContent(site: Site, id: string, html: string): Change {
  return changeElement(site, id, { content: html });
}

/** What an image shows, for people who can't see it. Empty for one that only decorates. */
export function setImageText(site: Site, id: string, text: string): Change {
  return changeElement(site, id, { attributes: { alt: () => text.replace(/\s+/g, " ").trim().slice(0, 300) } });
}

/**
 * Puts another photo in an image's place, in the same frame. The same photo elsewhere in the section
 * changes too, because a large one and its thumbnail belong together.
 */
export function replaceImage(site: Site, id: string, { src }: UploadedImage): Change {
  const section = site.sections.find(({ html }) => elementIds(html).includes(id));
  const images = section ? [...elements(parse(section.html))].filter(({ tagName }) => tagName === "img") : [];
  const target = images.find((image) => attribute(image, "data-id") === id);
  if (!target) throw new SiteError("That image is no longer on the page.");

  const old = attribute(target, "src");
  let next = site;
  for (const image of images.filter((image) => attribute(image, "src") === old)) {
    next = changeElement(next, attribute(image, "data-id")!, {
      attributes: {
        src: () => src,
        // These were about the old photo.
        alt: () => "",
        width: () => null,
        height: () => null,
      },
    }).site;
  }
  return { site: next, removed: [] };
}

/** How a new image looks. A chat edit can take it from there. */
const addedImages = {
  photo: {
    around: "mx-auto max-w-6xl px-5 py-10 md:px-10",
    image: "aspect-square w-40 rounded-full object-cover md:w-52",
  },
  wide: { around: "mx-auto max-w-6xl px-5 py-10 md:px-10", image: "h-auto w-full rounded-theme" },
} as const;
export type ImageShape = keyof typeof addedImages;
/** So that the canvas can have their CSS before anyone needs it. */
export const addedImageClasses: readonly string[] = Object.values(addedImages).flatMap(({ around, image }) =>
  `${around} ${image}`.split(" "),
);

/** Adds an image at the end of a section. */
export function addImage(site: Site, sectionId: string, { src, width, height }: UploadedImage, shape: ImageShape): Change {
  const section = site.sections.find(({ id }) => id === sectionId);
  if (!section) throw new SiteError("That section is no longer on the page.");
  const { around, image } = addedImages[shape];
  // With its size the browser keeps the space free, so the page doesn't jump when it loads.
  const html = `<figure class="${around}"><img src="${src}" alt="" width="${width}" height="${height}" loading="lazy" class="${image}"></figure>`;
  return replaceSection(site, sectionId, { html: section.html + html });
}

/** The image in a section that shows this file, the last one if there are more. */
export function findImage(site: Site, sectionId: string, src: string): string | null {
  const section = site.sections.find(({ id }) => id === sectionId);
  const image = section && [...elements(parse(section.html))].findLast((node) => attribute(node, "src") === src);
  return (image && attribute(image, "data-id")) ?? null;
}

/** Puts a copy right after the section. */
export function duplicateSection(site: Site, id: string): Change {
  const at = site.sections.findIndex((section) => section.id === id);
  const section = site.sections[at];
  if (!section) throw new SiteError("That section is no longer on the page.");
  const name = `${section.name.slice(0, 55).trim()} copy`;
  const taken = new Set(site.sections.flatMap(({ html }) => foldNames(html)));
  const renamed = new Map<string, string>();
  const html = renameFolds(section.html, (fold) => {
    const known = renamed.get(fold);
    if (known) return known;
    const base = fold.replace(/-\d+$/, "");
    let n = 2;
    while (taken.has(`${base}-${n}`)) n++;
    const next = `${base}-${n}`;
    taken.add(next);
    renamed.set(fold, next);
    return next;
  });
  const change = insertSection(site, { name, html }, at + 1);
  const copy = change.site.sections[at + 1];
  return { ...change, site: setSectionHidden(change.site, copy.id, section.hidden).site };
}

/** Where a section lands one step up (-1) or down (1), or null at the end of the page. */
export function nextPosition(
  site: Site,
  id: string,
  step: -1 | 1,
  /** On the page itself a hidden section can't be seen, so moving past it alone looks broken. */
  skipHidden = false,
): number | null {
  let at = site.sections.findIndex((section) => section.id === id);
  if (at === -1) return null;
  do at += step;
  while (skipHidden && site.sections[at]?.hidden);
  return site.sections[at] ? at : null;
}

export function stepSection(site: Site, id: string, step: -1 | 1, skipHidden = false): Change {
  const position = nextPosition(site, id, step, skipHidden);
  return position === null ? { site, removed: [] } : moveSection(site, id, position);
}

/** Turns what people type, such as `maya.dev` or an email address, into a link. Null if it isn't one. */
export function linkFromText(typed: string): string | null {
  const text = typed.trim();
  if (/^(#|(https?|mailto|tel):)/i.test(text)) return text === "#" ? null : safeLink(text);
  if (/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/.test(text)) return safeLink(`mailto:${text}`);
  if (/^\+?[\d\s().-]{7,}$/.test(text)) return safeLink(`tel:${text.replace(/[^\d+]/g, "")}`);
  if (/^[\p{L}\d-]+(\.[\p{L}\d-]+)+([/:?#]\S*)?$/u.test(text)) return safeLink(`https://${text}`);
  return null;
}

/** The short way to show a link in a field. `linkFromText` reads it back. */
export const textFromLink = (link: string) => link.replace(/^(mailto|tel):/, "");
