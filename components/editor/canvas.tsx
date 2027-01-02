import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import type { Site } from "@/lib/site/types";
import { PageView, type Details, type Selected, type TextResult } from "./canvas-dom";
import { beforeLeaving } from "./open-sites";
import type { ImagePlace } from "./use-image-upload";

export type Device = "desktop" | "phone";

const frames = { desktop: { width: 1200, maxHeight: Infinity }, phone: { width: 390, maxHeight: 844 } };
const MARGIN = 24;

type Box = { top: number; left: number; width: number; height: number };
type Outline = { box: Box; details: Details };

/** The page, live and editable, at the width of a desktop or a phone. */
export function Canvas({
  html,
  styles,
  site,
  building,
  device,
  fill,
  preview,
  selected,
  onSelect,
  onText,
  onFiles,
  onKey,
  toolbar,
  children,
}: {
  /** The whole document to start from. Later changes come in through `site`. */
  html: string;
  /** CSS for what the AI wrote since. */
  styles?: string;
  site: Site;
  /** New sections settle into place while the AI adds them. */
  building: boolean;
  device: Device;
  /** On a real phone the page takes the whole space, at its own size. */
  fill: boolean;
  preview: boolean;
  selected: Selected | null;
  onSelect: (selected: Selected | null) => void;
  onText: (id: string, result: TextResult) => boolean;
  /** Files dropped on an image, or anywhere else in a section. */
  onFiles: (place: ImagePlace, files: File[]) => void;
  /** Keys pressed while the page has focus. */
  onKey: (event: KeyboardEvent) => void;
  toolbar: (details: Details, editText: () => void) => ReactNode;
  children?: ReactNode;
}) {
  const [page, setPage] = useState<PageView | null>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [outline, setOutline] = useState<Outline | null>(null);
  const [hover, setHover] = useState<Box | null>(null);
  const [editing, setEditing] = useState(false);

  // The page can finish loading before React is ready to hear about it.
  const open = useCallback((frame: HTMLIFrameElement | null) => {
    const doc = frame?.contentDocument;
    if (doc?.readyState !== "complete" || !doc.querySelector("main")) return;
    setPage((now) => (now?.doc === doc ? now : new PageView(doc)));
  }, []);

  const measureSpace = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setSpace({ width: contentRect.width, height: contentRect.height }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const margin = fill ? 0 : MARGIN;
  const room = { width: Math.max(space.width - margin * 2, 0), height: Math.max(space.height - margin * 2, 0) };
  const width = fill ? room.width : frames[device].width;
  const scale = fill ? 1 : Math.min(1, room.width / width);
  const height = fill ? room.height : Math.min(room.height / (scale || 1), frames[device].maxHeight);
  const left = (space.width - width * scale) / 2;
  const top = (space.height - height * scale) / 2;

  useLayoutEffect(() => {
    if (styles) page?.setStyles(styles);
  }, [page, styles]);
  const show = useEffectEvent((next: Site) => page?.show(next, building));
  useLayoutEffect(() => show(site), [page, site]);

  useEffect(() => {
    page?.setMode({ editable: !preview, phone: device === "phone" || fill });
  }, [page, preview, device, fill]);

  // Keeps the outline on the selected element while the page scrolls, resizes or changes.
  useEffect(() => {
    if (!page) return;
    const { doc } = page;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const node = selected && page.find(selected);
        const details = selected && page.inspect(selected);
        const box = node && boxOf(node);
        setOutline(box && details && box.width > 0 ? { box, details } : null);
      });
    };
    const scrolled = () => {
      setHover(null);
      update();
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(doc.body);
    doc.addEventListener("scroll", scrolled, { passive: true });
    doc.addEventListener("input", update);
    doc.fonts.addEventListener("loadingdone", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      doc.removeEventListener("scroll", scrolled);
      doc.removeEventListener("input", update);
      doc.fonts.removeEventListener("loadingdone", update);
    };
  }, [page, site, selected, editing, width, height]);

  useEffect(() => {
    if (selected?.reveal) page?.find(selected)?.scrollIntoView({ block: selected.kind === "section" ? "start" : "center" });
  }, [page, selected]);

  function editText(target: Selected, at?: { x: number; y: number }) {
    const node = page?.find(target);
    if (!page || !node) return;
    setHover(null);
    setEditing(true);
    page.editText(
      node,
      (result) => {
        setEditing(false);
        return onText(target.id, result);
      },
      at,
    );
  }

  /** The first press selects. Pressing a text that's already selected edits it. */
  function press(target: Element, at?: { x: number; y: number }) {
    page?.endText();
    const next = page?.pick(target) ?? null;
    const again = next && next.kind === selected?.kind && next.id === selected.id;
    if (again && page?.inspect(next)?.kind === "text") editText(next, at);
    else onSelect(next);
  }

  const handleClick = useEffectEvent((event: MouseEvent) => {
    const target = elementOf(event);
    const link = target?.closest("a");
    if (link) event.preventDefault();
    if (preview) {
      if (link) follow(link);
    } else if (target && !target.closest("[contenteditable]")) {
      press(target, { x: event.clientX, y: event.clientY });
    }
    // A press on the title of a fold that's being edited places the cursor and leaves the fold as it is.
    if (page?.isEditing && target?.closest("summary")) event.preventDefault();
  });

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (page?.isEditing) return;
    const target = elementOf(event);
    if (!preview && event.key === "Enter" && target?.closest("[data-id]")) {
      event.preventDefault();
      press(target);
    } else onKey(event);
  });

  const handleHover = useEffectEvent((event: PointerEvent) => {
    const target = elementOf(event);
    const over = !preview && !page?.isEditing && event.pointerType === "mouse" && target && page?.pick(target);
    const node = over && page?.find(over);
    setHover(node ? boxOf(node) : null);
  });

  /** What a file would land on. Only images can be replaced, so a text stands for its section. */
  function placeUnder(event: DragEvent): Selected | null {
    const target = event.target as Node | null;
    const element = target?.nodeType === 3 ? target.parentElement : elementOf(event);
    const over = !preview && element && page?.pick(element);
    const details = over && page?.inspect(over);
    if (!details) return null;
    return details.kind === "image" ? over : { kind: "section", id: details.sectionId };
  }

  const handleDrag = useEffectEvent((event: DragEvent) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    // Otherwise the browser would open the file in the page's place.
    event.preventDefault();
    const place = placeUnder(event);
    const node = place && page?.find(place);
    event.dataTransfer.dropEffect = place ? "copy" : "none";
    setHover(node ? boxOf(node) : null);
  });

  const handleDrop = useEffectEvent((event: DragEvent) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    setHover(null);
    const place = placeUnder(event);
    const files = [...event.dataTransfer.files];
    if (!place || files.length === 0) return;
    page?.endText();
    onSelect(place);
    onFiles(place.kind === "element" ? { replace: place.id } : { section: place.id, shape: "wide" }, files);
  });

  useEffect(() => {
    if (!page) return;
    const { doc } = page;
    const stop = new AbortController();
    const { signal } = stop;
    doc.addEventListener("click", (event) => handleClick(event), { signal });
    // The middle mouse button opens links too.
    doc.addEventListener("auxclick", (event) => event.preventDefault(), { signal });
    doc.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
    doc.addEventListener("dragover", (event) => handleDrag(event), { signal });
    doc.addEventListener("drop", (event) => handleDrop(event), { signal });
    doc.addEventListener("dragleave", (event) => !event.relatedTarget && setHover(null), { signal });
    doc.addEventListener("keydown", (event) => handleKey(event), { signal });
    doc.addEventListener("pointermove", (event) => handleHover(event), { signal });
    doc.documentElement.addEventListener("pointerleave", () => setHover(null), { signal });
    const stopListening = beforeLeaving(() => page.endText());
    return () => {
      stop.abort();
      stopListening();
    };
  }, [page]);

  const place = (box: Box) => ({
    top: box.top * scale,
    left: box.left * scale,
    width: box.width * scale,
    height: box.height * scale,
  });
  const marked = !preview && outline;
  const spot = marked && place(marked.box);
  const inView = spot && spot.top < height * scale && spot.top + spot.height > 0;

  return (
    <main
      ref={measureSpace}
      aria-label="Your page"
      onClick={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
      }}
      // `clip` and not `hidden`, which scrolling to a section would move as well.
      // Above the app's grain, so colors look as they will on the real page. Kept out of
      // PostHog, because everything here is the user's own words.
      className="ph-no-capture relative z-40 min-h-0 min-w-0 flex-1 overflow-clip bg-bg"
    >
      <div
        className={`absolute overflow-clip ${fill ? "" : "rounded-control outline outline-line-strong"} ${space.width ? "" : "invisible"}`}
        style={{ top, left, width: width * scale, height: height * scale }}
      >
        <iframe
          ref={open}
          onLoad={(event) => open(event.currentTarget)}
          srcDoc={html}
          title="Your page"
          className="origin-top-left"
          style={{ width, height, scale }}
        />
        {!preview && hover && !editing && <Ring box={place(hover)} quiet />}
        {marked && spot && <Ring box={spot} dashed={editing} inside={marked.details.kind === "section"} />}
      </div>

      {marked && spot && inView && !editing && (
        <div
          className="pointer-events-none absolute inset-x-2 flex max-desk:bottom-2! max-desk:top-auto! max-desk:justify-center"
          style={{ top: toolbarTop(top + spot.top, top + spot.top + spot.height, space.height) }}
        >
          {/* Pushes the toolbar over its element, and gives way where there's no room. */}
          <div className="max-desk:hidden" style={{ flex: `0 1 ${Math.max(left + spot.left - 8, 0)}px` }} />
          {toolbar(marked.details, () => selected && editText(selected))}
        </div>
      )}
      {children}
    </main>
  );
}

const TOOLBAR = 46;

/** Above the element, or below it, or at the top of what can be seen of it. */
function toolbarTop(top: number, bottom: number, space: number) {
  if (top - TOOLBAR - 8 >= 8) return Math.min(top - TOOLBAR - 8, space - TOOLBAR - 8);
  if (bottom + 8 + TOOLBAR <= space - 8) return bottom + 8;
  return Math.max(top + 8, 8);
}

/** Two tones, so it shows on any color a page can have. */
function Ring({ box, quiet, dashed, inside }: { box: Box; quiet?: boolean; dashed?: boolean; inside?: boolean }) {
  const grow = inside || quiet ? 0 : 4;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-[0.1875rem] border-fg shadow-[0_0_0_1px_var(--color-bg),inset_0_0_0_1px_var(--color-bg)] ${
        quiet ? "border opacity-60" : "border-2"
      } ${dashed ? "border-dashed" : ""}`}
      style={{
        top: box.top - grow,
        left: box.left - grow,
        width: box.width + grow * 2,
        height: box.height + grow * 2,
      }}
    />
  );
}

function boxOf(node: Element): Box {
  const { top, left, width, height } = node.getBoundingClientRect();
  return { top, left, width, height };
}

/** `instanceof` doesn't work here: the iframe has an Element class of its own. */
function elementOf({ target }: Event): Element | null {
  return (target as Node | null)?.nodeType === 1 ? (target as Element) : null;
}

/** In the preview links work, but never take the editor away. */
function follow(link: HTMLAnchorElement) {
  const href = link.getAttribute("href") ?? "";
  if (href.startsWith("#")) {
    const section = [...link.ownerDocument.querySelectorAll("main > section")].find(
      ({ id }) => id === href.slice(1),
    );
    section?.scrollIntoView();
  } else if (/^https?:/.test(href)) window.open(href, "_blank", "noopener");
  else if (/^(mailto|tel):/.test(href)) window.location.href = href;
}
