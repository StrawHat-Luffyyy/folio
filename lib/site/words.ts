import { defaultTreeAdapter as tree, serialize, type DefaultTreeAdapterTypes as Dom } from "parse5";
import { attribute, cleanHtml, elements, parse } from "./clean";

/*
 * The words of a section, apart from its design. Someone's own words go in a template this way: the
 * AI only ever sees and writes plain text, so the HTML around it can't break.
 */

/** One text on the page. `*Words*` stand out in it, and a new line is a line break. */
export type Words = {
  id: string;
  tag: string;
  words: string;
  /** Where it links to, unless that is a part of this page. */
  link: string | null;
  /** The section of this page that it links to. */
  section?: string;
  /** It opens a fold, and the texts after it that are `in` the fold show then. */
  fold?: "opens" | "in";
};

export type NewWords = {
  /** Null hides it. */
  words: string | null;
  link?: string | null;
  /** Makes type that is sized for the sample's words smaller, such as 0.5 for half. */
  scale?: number;
};

const INLINE = ["i", "em", "b", "strong", "small", "span", "mark", "u"];
/** Counts such as 01 / 03 belong to the design. */
const isCount = (words: string) => /^\d\d(?: \/ \d\d)?$/.test(words);
/** Arrows and stars that only decorate. */
const isDecor = (node: Dom.Node) => tree.isElementNode(node) && attribute(node, "aria-hidden") === "true";
const isBreak = (node: Dom.Node) => tree.isElementNode(node) && node.tagName === "br";

const plain = (node: Dom.Node): string =>
  tree.isTextNode(node) ? node.value : "childNodes" in node && !isDecor(node) ? node.childNodes.map(plain).join("") : "";

function read(node: Dom.Element): string {
  const parts = node.childNodes.map((child) => {
    if (isBreak(child)) return "\n";
    const text = plain(child).replace(/\s+/g, " ");
    return tree.isElementNode(child) && text.trim() ? `*${text.trim()}*` : text;
  });
  return parts.join("").replace(/ *\n */g, "\n").trim();
}

/** The elements that hold text themselves, outermost first. */
function textNodes(root: Dom.ParentNode): Dom.Element[] {
  const found: Dom.Element[] = [];
  const look = (parent: Dom.ParentNode) => {
    for (const node of parent.childNodes) {
      if (!tree.isElementNode(node) || isDecor(node)) continue;
      if (!node.childNodes.some((child) => tree.isTextNode(child) && child.value.trim())) look(node);
      else if (!isCount(read(node))) found.push(node);
    }
  };
  look(root);
  return found;
}

/** Whether a text is the title of a fold or what's inside. A fold with only a title is a switch. */
function foldOf(node: Dom.Element): { place: "opens" | "in"; fold: Dom.Element } | null {
  let inTitle = false;
  for (let at: Dom.ParentNode | null = node; at && tree.isElementNode(at); at = at.parentNode) {
    if (at.tagName === "summary") inTitle = true;
    else if (at.tagName === "details") {
      const isSwitch = insideOf(at).length === 0;
      return isSwitch ? null : { place: inTitle ? "opens" : "in", fold: at };
    }
  }
  return null;
}

const insideOf = (fold: Dom.Element) =>
  fold.childNodes.flatMap((child) =>
    tree.isElementNode(child) && child.tagName !== "summary" ? textNodes({ ...fold, childNodes: [child] }) : [],
  );

const outside = (node: Dom.Element) => {
  const link = attribute(node, "href") ?? null;
  return link?.startsWith("#") ? null : link;
};

export const wordsIn = (html: string): Words[] =>
  textNodes(parse(html)).map((node) => {
    const fold = foldOf(node)?.place;
    const section = attribute(node, "href")?.match(/^#(.+)/)?.[1];
    return {
      id: attribute(node, "data-id") ?? "",
      tag: node.tagName,
      words: read(node),
      link: outside(node),
      ...(section && { section }),
      ...(fold && { fold }),
    };
  });

/**
 * The same design with other words. Texts that `changes` doesn't name stay. `anchors` says what links
 * to parts of this page become, and null hides them. What was hidden doesn't keep the sample's words.
 */
export function withWords(
  html: string,
  changes: ReadonlyMap<string, NewWords>,
  anchors: ReadonlyMap<string, string | null> = new Map(),
): string {
  const root = parse(html);
  const texts = textNodes(root);
  const gone = new Set<Dom.Element>();

  for (const node of texts) {
    const change = changes.get(attribute(node, "data-id") ?? "");
    if (!change) continue;
    write(node, change.words ?? "[Your text]");
    if (change.words === null) gone.add(node);
    if (change.scale && change.scale < 1) scaleType(node, change.scale);
    if (outside(node) !== null) setAttribute(node, "href", change.words === null ? null : (change.link ?? null));
  }
  for (const node of elements(root)) {
    const href = attribute(node, "href");
    const target = href?.startsWith("#") ? anchors.get(href.slice(1)) : undefined;
    if (target) setAttribute(node, "href", `#${target}`);
    else if (target === null) textNodes({ ...root, childNodes: [node] }).forEach((text) => gone.add(text));
  }

  // A fold that opens to nothing is broken, and so is one with nothing to press.
  for (const node of texts) {
    const { fold, place } = foldOf(node) ?? {};
    if (!fold) continue;
    if (insideOf(fold).every((text) => gone.has(text))) gone.add(node);
    else if (place === "opens") gone.delete(node);
  }

  for (const node of gone) {
    // What is around it goes too when nothing else is in there, such as a project with its photo.
    // A photo that only lost its caption still belongs to the design.
    let whole = node;
    for (let up = node.parentNode; up && tree.isElementNode(up); up = up.parentNode) {
      const around = textNodes(up);
      const hasImage = [...elements(up)].some(({ tagName }) => tagName === "img");
      if (!around.every((text) => gone.has(text)) || (hasImage && around.length < 2)) break;
      whole = up;
    }
    setAttribute(whole, "hidden", "");
  }
  return serialize(root);
}

/** Links right beside each other that lead off the page, such as the rows of a link page. */
function listIn(root: Dom.ParentNode): Dom.Element[] {
  for (const parent of elements(root)) {
    const links = parent.childNodes.filter(
      (node): node is Dom.Element => tree.isElementNode(node) && node.tagName === "a" && Boolean(outside(node)),
    );
    if (links.length > 1) return links;
  }
  return [];
}

/** The ids of a section's list of links. */
export const listedLinks = (html: string): string[] => listIn(parse(html)).map((node) => attribute(node, "data-id") ?? "");

/** The same section with room for at least this many links in its list, if it has one. */
export function withLongerList(html: string, count: number): string {
  const root = parse(html);
  const list = listIn(root);
  const [first] = list;
  const parent = first?.parentNode;
  if (!parent || list.length >= count) return html;
  for (let n = list.length; n < count; n++) {
    const [copy] = parse(serialize({ ...root, childNodes: [first] })).childNodes;
    copy.parentNode = parent;
    parent.childNodes.splice(parent.childNodes.indexOf(first) + 1, 0, copy);
  }
  // Gives the copies their own ids.
  return cleanHtml(serialize(root)).html;
}

function setAttribute(node: Dom.Element, name: string, value: string | null) {
  const attr = node.attrs.find((item) => item.name === name);
  if (value === null) node.attrs = node.attrs.filter((item) => item !== attr);
  else if (attr) attr.value = value;
  else node.attrs.push({ name, value });
}

function write(node: Dom.Element, words: string) {
  const old = node.childNodes;
  const styled = old.filter(
    (child): child is Dom.Element => tree.isElementNode(child) && !isDecor(child) && INLINE.includes(child.tagName),
  );
  const firstWord = old.findIndex((child) => !isDecor(child) && plain(child).trim());
  const before = old.slice(0, firstWord).filter(isDecor);
  const after = old.slice(firstWord).filter(isDecor);
  const lastText = old.filter((child) => tree.isTextNode(child) && child.value.trim()).at(-1);
  const hasGap = after.length > 0 && lastText !== undefined && /\s$/.test(plain(lastText));

  node.childNodes = [];
  const add = (child: Dom.ChildNode) => tree.appendChild(node, child);
  before.forEach(add);
  let used = 0;
  const lines = old.some(isBreak) ? words.split(/\s*\n\s*/) : [words.replace(/\s*\n\s*/g, " ")];
  lines.forEach((line, i) => {
    if (i > 0) add(tree.createElement("br", node.namespaceURI, []));
    for (const [, star, text] of line.matchAll(/\*([^*]+)\*|([^*]+)/g)) {
      const look = star && styled[Math.min(used, styled.length - 1)];
      if (!look) {
        tree.insertText(node, star ?? text);
        continue;
      }
      // A second one that looks the same gets its own id from the filter.
      const copy = tree.createElement(look.tagName as never, look.namespaceURI, look.attrs.map((attr) => ({ ...attr })));
      tree.insertText(copy, star);
      add(copy);
      used++;
    }
  });
  if (hasGap) tree.insertText(node, " ");
  after.forEach(add);
}

/** Only type that grows with the screen. Small fixed sizes wrap well enough. */
const growing = /(^|:)text-\[(?=[^\]]*(?:vw|cqw))[^\]]+\]$/;

export const growsWithScreen = (html: string, id: string): boolean => {
  const node = [...elements(parse(html))].find((item) => attribute(item, "data-id") === id);
  return sizedBy(node).length > 0;
};

/** The element that sets the size can be the one around it, such as a heading around a link. */
function sizedBy(node?: Dom.Element): Dom.Element[] {
  for (let at: Dom.ParentNode | null | undefined = node; at && tree.isElementNode(at); at = at.parentNode) {
    if (attribute(at, "class")?.split(" ").some((name) => growing.test(name))) return [at];
    // Further out, the size is for more than this text.
    if (at !== node && at.childNodes.filter((child) => plain(child).trim()).length > 1) break;
  }
  return [];
}

function scaleType(node: Dom.Element, scale: number) {
  for (const sized of sizedBy(node)) {
    const classes = (attribute(sized, "class") ?? "").split(" ").map((name) =>
      growing.test(name) ? name.replace(/\d*\.?\d+(?=vw|cqw|vh|px)/g, (size) => String(Math.round(Number(size) * scale * 100) / 100)) : name,
    );
    setAttribute(sized, "class", classes.join(" "));
  }
}
