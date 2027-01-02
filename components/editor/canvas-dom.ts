import { isSwitchClass, type Align } from "@/lib/site/edit";
import { themeValues } from "@/lib/site/theme";
import type { Site } from "@/lib/site/types";

/*
 * Reads and updates the page inside the editor's iframe. It only ever shows HTML that came out
 * of the functions in lib/site, and the page's own policy stops anything in it from running.
 */

export type Selected = {
  kind: "section" | "element";
  id: string;
  /** Scroll to it, because it was picked outside the page or has moved. */
  reveal?: boolean;
};

export type Details = {
  kind: "section" | "text" | "image";
  sectionId: string;
  bold: boolean;
  italic: boolean;
  /** The same without what was set by hand. */
  designed: () => { bold: boolean; italic: boolean };
  /** Null when aligning it would change nothing, as for a button that is as wide as its text. */
  align: Align | null;
  /** The link it is, or sits in. */
  link: { id: string; href: string } | null;
  /** What an image shows, in words. Empty if nobody said. */
  alt: string;
};

export type TextResult = { html: string } | "unchanged" | "empty";

type Point = { x: number; y: number };

/** Elements that run along in a line of text. */
const INLINE = new Set(
  (
    "a abbr b br cite code del em i ins kbd mark q s samp small span strong sub sup time u var wbr"
  ).split(" "),
);

const isInline = (node: Element) => INLINE.has(node.localName);
const hasOwnText = (node: Element) =>
  [...node.childNodes].some((child) => child.nodeType === 3 && child.nodeValue?.trim());
const isText = (node: Element) =>
  hasOwnText(node) && [...node.querySelectorAll("*")].every(isInline);

export class PageView {
  private site?: Site;
  /** The HTML each section was last made from. */
  private shown = new WeakMap<Element, string>();
  private finishText: (() => void) | null = null;
  /** The text that is being edited. */
  private edited: Element | null = null;

  constructor(readonly doc: Document) {}

  private get main() {
    return this.doc.querySelector("main")!;
  }

  get isEditing() {
    return this.finishText !== null;
  }

  /** Keeps what was typed. Losing focus does this too, but not in a window that has none. */
  endText() {
    this.finishText?.();
  }

  private sheet?: CSSStyleSheet;

  /**
   * Adds CSS for classes the page didn't have when it was opened. The page's policy refuses new
   * style tags. A sheet made by script isn't one, and it comes after the first CSS.
   */
  setStyles(css: string) {
    const view = this.doc.defaultView as (Window & typeof globalThis) | null;
    if (!view) return;
    if (!this.sheet) {
      this.sheet = new view.CSSStyleSheet();
      this.doc.adoptedStyleSheets = [this.sheet];
    }
    this.sheet.replaceSync(css);
  }

  /**
   * Changes only what differs, so images don't reload and the page doesn't jump. With `arrive`, new
   * sections settle into place.
   */
  show(site: Site, arrive = false) {
    this.site = site;
    const root = this.doc.documentElement;
    for (const [name, value] of Object.entries(themeValues(site.theme))) {
      root.style.setProperty(name, value);
    }
    root.style.colorScheme = site.theme.mode;

    const old = new Map([...this.main.children].map((section) => [section.id, section]));
    let place = this.main.firstElementChild;
    for (const { id, html, hidden } of site.sections) {
      if (hidden) continue;
      const isNew = !old.has(id);
      const section = old.get(id) ?? this.doc.createElement("section");
      old.delete(id);
      section.id = id;
      if (this.shown.get(section) !== html) this.fill(section, html);
      if (section === place) place = place.nextElementSibling;
      else this.main.insertBefore(section, place);
      if (isNew && arrive && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        section.animate([{ opacity: 0, transform: "translateY(2rem)" }, {}], {
          duration: 900,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        });
      }
    }
    for (const section of old.values()) section.remove();
  }

  private fill(section: Element, html: string) {
    const next = this.doc.createElement("template");
    next.innerHTML = html;
    patchChildren(section, next.content, this.edited);
    this.shown.set(section, html);
    // So texts and images can be reached with the Tab key. Links already can.
    for (const node of section.querySelectorAll<HTMLElement>("[data-id]:not(a)")) {
      const pickable = node.localName === "img" || (isText(node) && this.textAround(node) === node);
      if (pickable) node.tabIndex = 0;
      else node.removeAttribute("tabindex");
    }
  }

  setMode({ editable, phone }: { editable: boolean; phone: boolean }) {
    const root = this.doc.documentElement;
    root.toggleAttribute("data-editing", editable);
    // A phone's scrollbar floats over the page instead of taking up width.
    root.style.scrollbarWidth = phone ? "none" : "thin";
  }

  find({ kind, id }: Selected): HTMLElement | null {
    const nodes =
      kind === "section" ? this.main.children : this.main.querySelectorAll(`[data-id="${id}"]`);
    const node = [...nodes].find((item) => kind === "element" || item.id === id);
    return (node as HTMLElement | undefined) ?? null;
  }

  /** The text a click on this element means: a bold word belongs to its paragraph, a link is its own. */
  private textAround(target: Element): Element | null {
    let node = target;
    while (!hasOwnText(node)) {
      if (!isInline(node) || !node.parentElement) return null;
      node = node.parentElement;
    }
    while (node.localName !== "a" && isInline(node) && node.parentElement && hasOwnText(node.parentElement)) {
      node = node.parentElement;
    }
    return isText(node) ? node : null;
  }

  pick(target: Element): Selected | null {
    const section = target.closest("main > section");
    if (!section) return null;
    const node = target.localName === "img" ? target : this.textAround(target);
    const id = node !== section && node?.getAttribute("data-id");
    return id ? { kind: "element", id } : { kind: "section", id: section.id };
  }

  inspect(selected: Selected): Details | null {
    const node = this.find(selected);
    if (!node) return null;
    const style = this.doc.defaultView!.getComputedStyle(node);
    const link = node.closest("a");
    const align = ({ center: "center", right: "right", end: "right" } as const)[style.textAlign];
    return {
      kind: selected.kind === "section" ? "section" : node.localName === "img" ? "image" : "text",
      sectionId: node.closest("main > section")!.id,
      ...slantAndWeight(style),
      designed() {
        const classes = node.className;
        node.classList.remove(...[...node.classList].filter(isSwitchClass));
        const designed = slantAndWeight(style);
        node.className = classes;
        return designed;
      },
      align: hasRoomToAlign(node, style) ? (align ?? "left") : null,
      link: link && { id: link.dataset.id!, href: link.getAttribute("href") ?? "" },
      alt: node.getAttribute("alt") ?? "",
    };
  }

  /**
   * Makes a text editable until it loses focus, or Enter or Escape is pressed. `onEnd` gets what
   * was typed and says whether the site took it. If not, the old text comes back.
   */
  editText(node: HTMLElement, onEnd: (result: TextResult) => boolean, at?: Point) {
    this.endText();
    const { doc } = this;
    // Spaces show as typed while editing, so the ones that only lay out the HTML have to go.
    const keepsLines = doc.defaultView!.getComputedStyle(node).whiteSpace.startsWith("pre");
    if (!keepsLines) tidySpaces(node);
    const before = node.innerHTML;

    const finish = () => {
      if (this.finishText !== finish) return;
      this.finishText = null;
      this.edited = null;
      stop.abort();
      const isUnchanged = node.innerHTML === before;
      if (!keepsLines) newlinesToBreaks(node);
      const html = node.innerHTML.replace(/(\s*<br\b[^>]*>)+\s*$/, "");
      const isEmpty = !node.textContent?.trim();
      node.removeAttribute("contenteditable");
      node.blur();

      const section = node.closest("main > section");
      // What's on screen no longer matches what was saved, whatever happens next.
      if (section) this.shown.delete(section);
      const changed = onEnd(isEmpty ? "empty" : isUnchanged ? "unchanged" : { html });
      if (!changed && this.site) this.show(this.site);
    };
    this.finishText = finish;
    this.edited = node;
    // Someone using the keyboard carries on from the same text.
    const finishByKey = () => {
      finish();
      node.focus({ preventScroll: true });
    };

    const stop = new AbortController();
    const { signal } = stop;
    node.addEventListener("blur", finish, { signal });
    node.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        finishByKey();
      },
      { signal },
    );
    // In the title of a fold, letting go of the space bar would also fold it and end the editing.
    node.addEventListener(
      "keyup",
      (event) => {
        if (event.key === " ") event.preventDefault();
      },
      { signal },
    );
    node.addEventListener(
      "beforeinput",
      (event) => {
        // Typing, deleting and the browser's own undo. Formatting would add styles the filter drops.
        if (/^(insert(Text|CompositionText|FromComposition|ReplacementText|LineBreak)|delete|history)/.test(event.inputType)) return;
        event.preventDefault();
        if (event.inputType === "insertParagraph") finishByKey();
      },
      { signal },
    );
    node.addEventListener(
      "paste",
      (event) => {
        event.preventDefault();
        const text = event.clipboardData?.getData("text/plain").replace(/\s+/g, " ");
        // The old command is still the only way to insert text that Ctrl+Z can take back.
        if (text) doc.execCommand("insertText", false, text);
      },
      { signal },
    );
    node.addEventListener("drop", (event) => event.preventDefault(), { signal });

    node.contentEditable = "true";
    node.focus({ preventScroll: true });
    placeCursor(doc, node, at);
  }
}

const slantAndWeight = ({ fontWeight, fontStyle }: CSSStyleDeclaration) => ({
  bold: Number(fontWeight) >= 600,
  italic: fontStyle !== "normal",
});

/** What is typed in `edited` isn't saved yet, so its words stay. Its look can still change. */
function patchChildren(old: Element, next: Element | DocumentFragment, edited: Element | null) {
  const now = [...old.childNodes];
  const then = [...next.childNodes];
  const sameShape =
    now.length === then.length && now.every((node, i) => node.nodeName === then[i].nodeName);
  if (!sameShape) {
    old.replaceChildren(...then);
    return;
  }
  now.forEach((node, i) => {
    const other = then[i];
    if (node.nodeType !== 1) {
      if (node.nodeValue !== other.nodeValue) node.nodeValue = other.nodeValue;
      return;
    }
    const [a, b] = [node as Element, other as Element];
    for (const { name } of [...a.attributes]) {
      // `fill` looks after tabindex. Taking it away, even for a moment, drops focus.
      // And whether something is folded open is up to whoever is looking.
      if (a === edited && name === "contenteditable") continue;
      if (name !== "tabindex" && !isFold(a, name) && !b.hasAttribute(name)) a.removeAttribute(name);
    }
    for (const { name, value } of b.attributes) {
      if (!isFold(a, name) && a.getAttribute(name) !== value) a.setAttribute(name, value);
    }
    if (a !== edited) patchChildren(a, b, edited);
  });
}

const isFold = (node: Element, name: string) => name === "open" && node.localName === "details";

function textNodes(node: Node): Text[] {
  return [...node.childNodes].flatMap((child) =>
    child.nodeType === 3 ? [child as Text] : textNodes(child),
  );
}

/** What a browser does when it shows HTML: runs of spaces become one, and none are left at the ends. */
function tidySpaces(node: Element) {
  const texts = textNodes(node);
  for (const text of texts) {
    const tidy = text.data.replace(/[ \t\r\n]+/g, " ");
    if (tidy !== text.data) text.data = tidy;
  }
  const [first, last] = [texts[0], texts.at(-1)];
  if (first?.data.startsWith(" ")) first.data = first.data.slice(1);
  if (last?.data.endsWith(" ")) last.data = last.data.slice(0, -1);
}

/** Browsers add a line break as a newline while spaces show as typed. The page needs a real one. */
function newlinesToBreaks(node: Element) {
  for (const text of textNodes(node)) {
    const lines = text.data.split("\n");
    if (lines.length === 1) continue;
    const parts = lines.flatMap((line, i) => (i ? [node.ownerDocument.createElement("br"), line] : [line]));
    text.replaceWith(...parts);
  }
}

/** False for something exactly as wide as its one line of text, such as a button. */
function hasRoomToAlign(node: HTMLElement, style: CSSStyleDeclaration) {
  if (style.display.startsWith("inline")) return false;
  const range = node.ownerDocument.createRange();
  range.selectNodeContents(node);
  const text = range.getBoundingClientRect();
  const room = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const lines = new Set([...range.getClientRects()].map(({ top }) => Math.round(top)));
  return lines.size > 1 || text.width < room - 1;
}

/** Puts the cursor where the click was, or selects everything when there was none. */
function placeCursor(doc: Document, node: Element, at?: Point) {
  const range = doc.createRange();
  range.selectNodeContents(node);
  if (at) {
    const spot = doc.caretPositionFromPoint?.(at.x, at.y);
    // Safari before 18.4 only has the older function.
    const older = spot ? null : doc.caretRangeFromPoint?.(at.x, at.y);
    const container = spot?.offsetNode ?? older?.startContainer;
    if (container && node.contains(container)) {
      range.setStart(container, spot?.offset ?? older?.startOffset ?? 0);
      range.collapse(true);
    } else range.collapse(false);
  }
  const selection = doc.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}
