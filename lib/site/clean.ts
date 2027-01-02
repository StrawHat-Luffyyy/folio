import {
  defaultTreeAdapter as tree,
  html as spec,
  parseFragment,
  serialize,
  serializeOuter,
  type DefaultTreeAdapterTypes as Dom,
} from "parse5";
import { isUpload } from "./image";
import { SiteError } from "./types";

/*
 * The filter every piece of section HTML goes through before it is saved.
 * It keeps what is on the lists below and drops everything else. parse5 reads HTML
 * by the same rules as browsers, so what is checked here is what a browser builds.
 */

const MAX_LENGTH = 100_000;
const MAX_DEPTH = 40;
const MAX_CLASS_LENGTH = 200;

const TAGS = new Set(
  (
    "div section header footer main nav article aside hgroup address h1 h2 h3 h4 h5 h6 p " +
    "span a strong b em i u s del ins small sub sup mark abbr cite q code kbd samp var time br wbr " +
    "ul ol li dl dt dd blockquote pre hr figure figcaption img details summary " +
    "table caption colgroup col thead tbody tfoot tr th td"
  ).split(" "),
);

/** Removed together with what's inside. Any other unknown tag goes but keeps its text. */
const DROPPED_WHOLE = new Set(
  (
    "script style template noscript iframe frame frameset noframes object embed applet param " +
    "svg math title head meta link base textarea select option optgroup datalist input button " +
    "audio video source track canvas map area xmp plaintext noembed portal dialog slot"
  ).split(" "),
);

const ANY_TAG = ["class", "data-id", "hidden", "title", "lang", "dir", "role"];
const BY_TAG: Record<string, string[]> = {
  a: ["href"],
  img: ["src", "alt", "width", "height", "loading"],
  time: ["datetime"],
  ol: ["start", "reversed"],
  // Folds that share a name close each other. It's how a page without JavaScript switches things.
  details: ["open", "name"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan", "scope"],
  col: ["span"],
  colgroup: ["span"],
};

/** CSS functions allowed in classes such as `w-[calc(100%-2rem)]`, and selectors in `[&:not(...)]:`. */
const CSS_FUNCTIONS = new Set(
  (
    "calc min max clamp var minmax repeat fit-content --spacing --alpha " +
    "rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark " +
    "linear-gradient radial-gradient conic-gradient " +
    "repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient " +
    "translate translatex translatey translate3d rotate scale scalex scaley skew skewx skewy " +
    "blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia " +
    "cubic-bezier steps linear circle ellipse inset polygon " +
    "not is where has nth-child nth-last-child nth-of-type nth-last-of-type"
  ).split(" "),
);

const ELEMENT_ID = /^[a-z0-9]{4,16}$/;

/** Images load only from us: the samples in the app and what people uploaded to our Blob store. */
export function isOwnImage(src: string): boolean {
  return /^\/samples\/[\w-]+\.(?:webp|png|jpe?g)$/.test(src) || isUpload(src);
}

/** The link as it may be saved, or null if it isn't one we allow. */
export function safeLink(href: string): string | null {
  const link = href.trim();
  if (/^#[\w-]*$/.test(link)) return link;
  // Browsers ignore tabs, newlines and case in a scheme. So does URL, which is why it decides.
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
}

/** Classes become CSS, so they could load images, style the rest of the page, break out of the style tag or cut it short. */
export function isSafeClass(className: string): boolean {
  if (className.length > MAX_CLASS_LENGTH || /[\\<;{}`]|\/\*/.test(className)) return false;
  // Free-form values sit in `w-[...]` or `w-(--name,...)`. Both can hold any CSS.
  const open = className.search(/[[(]/);
  if (open === -1) return true;

  const value = className.slice(open);
  if (!isClosed(value) || !staysInside(className)) return false;

  const withoutOwnImages = value.replace(
    /url\((['"]?)([^'"()]*)\1\)/g,
    (whole, _quote, src) => (isOwnImage(src) ? "" : whole),
  );
  return [...withoutOwnImages.matchAll(/([\w-]*)\(/g)].every(([, name]) => {
    // No CSS function ends in a dash: that's a second class value, as in `[&>li]:w-(--gap)`.
    if (!name || name.endsWith("-")) return true;
    // A minus sign can sit in front, as in `-var(--gap)`.
    return CSS_FUNCTIONS.has(name.toLowerCase().replace(/^-(?!-)/, ""));
  });
}

/** An open quote or bracket would swallow the CSS that comes after it, and `@` starts a rule. */
function isClosed(value: string): boolean {
  const open: string[] = [];
  let quote = "";
  for (const char of value) {
    if (char === "@" && open.length) return false;
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"') quote = char;
    else if (char === "(") open.push(")");
    else if (char === "[") open.push("]");
    else if ((char === ")" || char === "]") && open.pop() !== char) return false;
  }
  return !open.length && !quote;
}

/**
 * A variant such as `[body:has(&)_.x]:` styles whatever its selector finds, anywhere on the page. One that
 * starts at the element itself, and has no second selector after a comma, finds nothing outside the section.
 */
function staysInside(className: string): boolean {
  const variants = splitOutside(className, ":").slice(0, -1);
  return variants.every(
    (variant) =>
      !variant.startsWith("[") || (variant.startsWith("[&") && splitOutside(variant.slice(1, -1), ",").length === 1),
  );
}

/** Splits where the separator isn't in brackets or quotes. */
function splitOutside(text: string, separator: string): string[] {
  const parts = [""];
  let depth = 0;
  let quote = "";
  for (const char of text) {
    if (char === separator && !depth && !quote) {
      parts.push("");
      continue;
    }
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"') quote = char;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    parts[parts.length - 1] += char;
  }
  return parts;
}

type Options = {
  /** Element ids already used elsewhere on the site. */
  taken?: Iterable<string>;
  /** The tag the HTML will sit in. Matters for pieces of lists and tables. */
  parent?: string;
};

export type Cleaned = { html: string; removed: string[] };

/** Cleans HTML and gives every element its own `data-id`. Ids that are free stay as they are. */
export function cleanHtml(dirty: string, { taken = [], parent = "section" }: Options = {}): Cleaned {
  if (typeof dirty !== "string") throw new SiteError("The HTML has to be text.");
  checkLength(dirty);
  const reserved = [...taken];
  const removed = new Set<string>();
  let html = dirty;

  // Taking tags out can change how the rest is read, so repeat until nothing changes.
  for (let pass = 0; pass < 6; pass++) {
    const root = parse(html, parent);
    cleanChildren(root, { used: new Set(reserved), removed }, 0);
    const next = serialize(root);
    // Ids make it longer. What is saved has to fit too, or it could never be edited again.
    checkLength(next);
    if (next === html) return { html, removed: [...removed] };
    html = next;
  }
  throw new SiteError("This HTML is too tangled to clean. Try a simpler version.");
}

function checkLength(html: string) {
  if (html.length > MAX_LENGTH) {
    throw new SiteError("This is too long for one section. Split it into smaller ones.");
  }
}

type Pass = { used: Set<string>; removed: Set<string> };

function cleanChildren(parent: Dom.ParentNode, pass: Pass, depth: number) {
  const kept: Dom.ChildNode[] = [];

  for (const node of parent.childNodes) {
    if (tree.isTextNode(node)) {
      kept.push(node);
      continue;
    }
    if (!tree.isElementNode(node)) continue;

    const tag = node.tagName;
    const known = TAGS.has(tag) && node.namespaceURI === spec.NS.HTML;
    if (!known) pass.removed.add(`<${short(tag)}>`);
    if (node.namespaceURI !== spec.NS.HTML || DROPPED_WHOLE.has(tag)) continue;
    if (depth >= MAX_DEPTH) {
      pass.removed.add("elements nested too deeply");
      continue;
    }

    if (known) {
      cleanAttributes(node, pass);
      if (tag === "img" && !tree.getAttrList(node).some(({ name }) => name === "src")) {
        pass.removed.add("an image without an allowed address");
        continue;
      }
    }
    cleanChildren(node, pass, depth + 1);
    if (known) kept.push(node);
    else kept.push(...node.childNodes);
  }

  for (const node of kept) node.parentNode = parent;
  parent.childNodes = kept;
}

function cleanAttributes(node: Dom.Element, { used, removed }: Pass) {
  const tag = node.tagName;
  const attrs: Dom.Element["attrs"] = [];
  let id = "";

  for (const { name, value } of node.attrs) {
    if (!ANY_TAG.includes(name) && !BY_TAG[tag]?.includes(name) && !/^aria-[a-z]+$/.test(name)) {
      removed.add(`${short(name)} on <${tag}>`);
    } else if (name === "data-id") {
      if (ELEMENT_ID.test(value) && !used.has(value)) id = value;
    } else if (name === "href") {
      const link = safeLink(value);
      if (link === null) removed.add(`link to ${short(value)}`);
      else attrs.push({ name, value: link });
    } else if (name === "src") {
      if (isOwnImage(value)) attrs.push({ name, value });
      else removed.add(`image from ${short(value)}`);
    } else if (name === "class") {
      const safe: string[] = [];
      for (const item of value.split(/\s+/).filter(Boolean)) {
        if (isSafeClass(item)) safe.push(item);
        else removed.add(`class ${short(item)}`);
      }
      if (safe.length) attrs.push({ name, value: safe.join(" ") });
    } else {
      attrs.push({ name, value });
    }
  }

  while (!id || used.has(id)) id = newElementId();
  used.add(id);
  node.attrs = [{ name: "data-id", value: id }, ...attrs];
}

function newElementId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join("");
}

const short = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 60 ? `${line.slice(0, 60)}…` : line;
};

/* Reading and changing HTML that is already clean. */

export function parse(html: string, parent = "section") {
  return parseFragment(tree.createElement(parent as spec.TAG_NAMES, spec.NS.HTML, []), html, {});
}

export function* elements(parent: Dom.ParentNode): Generator<Dom.Element> {
  for (const node of parent.childNodes) {
    if (!tree.isElementNode(node)) continue;
    yield node;
    yield* elements(node);
  }
}

export const attribute = (node: Dom.Element, name: string) =>
  node.attrs.find((attr) => attr.name === name)?.value;

export function elementIds(html: string): string[] {
  return [...elements(parse(html))].flatMap((node) => attribute(node, "data-id") ?? []);
}

export function classNames(html: string): string[] {
  return [...elements(parse(html))].flatMap(
    (node) => attribute(node, "class")?.split(" ") ?? [],
  );
}

export type ElementInfo = {
  tag: string;
  classes: string[];
  words: string;
  /** The element itself, then each one around it, from the inside out. */
  around: { tag: string; classes: string[] }[];
};

/** What one element is, or null if it isn't here. */
export function elementInfo(html: string, id: string): ElementInfo | null {
  const node = [...elements(parse(html))].find((item) => attribute(item, "data-id") === id);
  if (!node) return null;
  const around: ElementInfo["around"] = [];
  for (let at: Dom.ParentNode | null = node; at && tree.isElementNode(at); at = at.parentNode) {
    around.push({ tag: at.tagName, classes: attribute(at, "class")?.split(" ") ?? [] });
  }
  return { ...around[0], words: words(node).replace(/\s+/g, " ").trim(), around };
}

/** Leaves out elements marked `hidden`, so a visitor can't find them in the page's source. */
export function withoutHidden(html: string): string {
  const root = parse(html);
  for (const node of [...elements(root)]) {
    if (attribute(node, "hidden") !== undefined) tree.detachNode(node);
  }
  return serialize(root);
}

/** The outermost elements marked `hidden`, with a few of their words to tell them apart. */
export function hiddenElements(html: string): { id: string; label: string }[] {
  const found: { id: string; label: string }[] = [];
  const look = (parent: Dom.ParentNode) => {
    for (const node of parent.childNodes) {
      if (!tree.isElementNode(node)) continue;
      const id = attribute(node, "data-id");
      if (id && attribute(node, "hidden") !== undefined) {
        const image = [...elements({ ...parent, childNodes: [node] })].find((n) => n.tagName === "img");
        found.push({ id, label: short(words(node)) || (image && attribute(image, "alt")) || "Image" });
      } else look(node);
    }
  };
  look(parse(html));
  return found;
}

/** The names that folds here share, so that opening one closes the others. */
export const foldNames = (html: string): string[] =>
  [...elements(parse(html))].flatMap((node) => (node.tagName === "details" && attribute(node, "name")) || []);

/** Renames the folds. They reach across the whole page, so two switches with one name would close each other. */
export function renameFolds(html: string, rename: (name: string) => string): string {
  const root = parse(html);
  for (const node of elements(root)) {
    const name = node.tagName === "details" && node.attrs.find((attr) => attr.name === "name");
    // Folds with an empty name aren't a group.
    if (name && name.value) name.value = rename(name.value);
  }
  return serialize(root);
}

/** A few words of some HTML, or what an image in it shows, to tell it apart from the rest. */
export function labelOf(html: string): string {
  const root = parse(html);
  const image = [...elements(root)].find((node) => node.tagName === "img");
  return short(words(root)) || (image && attribute(image, "alt")) || "Image";
}

const words = (node: Dom.Node): string => {
  if (tree.isTextNode(node)) return node.value;
  return "childNodes" in node ? node.childNodes.map(words).join(" ") : "";
};

export type ElementChange = {
  /** Given an attribute's value now, returns the new one. Null takes it off. */
  attributes?: Record<string, (now: string | null) => string | null>;
  /** New HTML for what's inside. */
  content?: string;
};

/** One element's HTML with something changed, ready for `updateElement`. Null if it isn't here. */
export function changedElement(
  html: string,
  id: string,
  { attributes = {}, content }: ElementChange,
): string | null {
  const node = [...elements(parse(html))].find((n) => attribute(n, "data-id") === id);
  if (!node) return null;
  for (const [name, change] of Object.entries(attributes)) {
    const value = change(attribute(node, name) ?? null);
    const attr = node.attrs.find((a) => a.name === name);
    if (value === null) node.attrs = node.attrs.filter((a) => a !== attr);
    else if (attr) attr.value = value;
    else node.attrs.push({ name, value });
  }
  if (content !== undefined) node.childNodes = parse(content, node.tagName).childNodes;
  return serializeOuter(node);
}

/** Swaps one element for new HTML, which keeps the id. Null if the element isn't here. */
export function replaceElement(
  html: string,
  id: string,
  replacement: string,
  takenElsewhere: string[],
): Cleaned | null {
  const root = parse(html);
  const target = [...elements(root)].find((node) => attribute(node, "data-id") === id);
  if (!target?.parentNode) return null;

  const inside = new Set([...elements(target)].map((node) => attribute(node, "data-id")));
  const taken = [...takenElsewhere, ...elementIds(html).filter((other) => !inside.has(other))];
  const holder = target.parentNode;
  const parent = tree.isElementNode(holder) ? holder.tagName : "section";

  const cleaned = cleanHtml(replacement, { taken, parent });
  const nodes = parse(cleaned.html, parent).childNodes.filter(
    (node) => !tree.isTextNode(node) || node.value.trim(),
  );
  const [element] = nodes;
  if (nodes.length !== 1 || !tree.isElementNode(element)) {
    throw new SiteError("An element can only be replaced by exactly one element.");
  }
  for (const attr of element.attrs) if (attr.name === "data-id") attr.value = id;

  tree.insertBefore(holder, element, target);
  tree.detachNode(target);
  const joined = serialize(root);
  // Browsers move some elements, such as a div in a paragraph. That could carry text out of a
  // hidden element, so the new one has to stay where it was put.
  if (serialize(parse(joined)) !== joined) {
    throw new SiteError("That kind of element can't go there. Replace the one around it instead.");
  }
  const whole = cleanHtml(joined, { taken: takenElsewhere });
  return { html: whole.html, removed: [...new Set([...cleaned.removed, ...whole.removed])] };
}
