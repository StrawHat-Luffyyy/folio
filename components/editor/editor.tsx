"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { Logo } from "@/components/logo";
import type { Autosave, History } from "@/lib/site/autosave";
import { deleteSection, setSectionHidden, setTheme, type Change } from "@/lib/site/change";
import { duplicateSection, setContent, stepSection } from "@/lib/site/edit";
import type { Site } from "@/lib/site/types";
import { Canvas, type Device } from "./canvas";
import type { Selected, TextResult } from "./canvas-dom";
import { IconButton, Segments } from "./icon-button";
import { LookPanel } from "./look-panel";
import { SaveProblem, saveWords } from "./save-status";
import { SectionsPanel } from "./sections-panel";
import { Toast, type Message } from "./toast";
import { Toolbar } from "./toolbar";
import { useAutosave } from "./use-autosave";
import { useSite, type EditKind } from "./use-site";

/** Makes one change. With a message, it shows that and offers to undo. Null if nothing changed. */
export type Edit = (
  kind: EditKind,
  change: (site: Site) => Change,
  message?: string,
) => Site | null;

export type SectionActions = {
  move: (id: string, step: -1 | 1, skipHidden?: boolean) => void;
  duplicate: (id: string) => void;
  setHidden: (id: string, hidden: boolean) => void;
  remove: (id: string) => void;
};

type Tab = "look" | "sections";
const tabs = [["look", "Look"], ["sections", "Sections"]] as const;

// The same width as --breakpoint-desk.
const smallScreen = "(width < 56.25rem)";

function useSmallScreen() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(smallScreen);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(smallScreen).matches,
    () => false,
  );
}

export function Editor({
  siteId,
  revision,
  history,
  canvas,
  unsaved,
}: {
  siteId: string;
  /** The saved revision this starts from. */
  revision: number;
  /** The saved page and what Undo goes back to. */
  history: History;
  /** The page's first HTML, from `renderCanvas`. */
  canvas: string;
  /** Carries on with this one's edits, which `history` has too. */
  unsaved?: Autosave;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<Message | null>(null);
  const saving = useAutosave(siteId, revision, history, canvas, unsaved);
  const { site, canUndo, apply, undo } = useSite(siteId, history, saving.change, (text) =>
    setMessage({ text, canUndo: false }),
  );
  const [asking, setAsking] = useState<"load" | "leave" | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [triedAccent, setTriedAccent] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<Tab>("look");
  const [panelOpen, setPanelOpen] = useState(true);
  /** On a phone the panel is a sheet, closed until someone asks for it. */
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useRef<HTMLButtonElement>(null);
  const isSmall = useSmallScreen();

  const shown = useMemo(
    () => (triedAccent ? setTheme(site, { colors: { accent: triedAccent } }).site : site),
    [site, triedAccent],
  );

  const edit: Edit = (kind, change, text) => {
    setMessage(null);
    const next = apply(kind, change);
    if (next && text) setMessage({ text, canUndo: true });
    return next;
  };

  function goBack() {
    setMessage(null);
    setTriedAccent(null);
    undo();
  }

  const sections: SectionActions = {
    move(id, step, skipHidden) {
      if (edit("section", (now) => stepSection(now, id, step, skipHidden))) {
        setSelected({ kind: "section", id, reveal: true });
      }
    },
    duplicate(id) {
      const next = edit("section", (now) => duplicateSection(now, id));
      const copy = next?.sections[next.sections.findIndex((section) => section.id === id) + 1];
      if (copy) setSelected({ kind: "section", id: copy.id, reveal: true });
    },
    setHidden(id, hidden) {
      const text = hidden ? "Section hidden. Bring it back under Sections." : undefined;
      if (!edit("section", (now) => setSectionHidden(now, id, hidden), text)) return;
      setSelected(hidden ? null : { kind: "section", id, reveal: true });
    },
    remove(id) {
      if (edit("section", (now) => deleteSection(now, id), "Section deleted.")) setSelected(null);
    },
  };

  function finishText(id: string, result: TextResult): boolean {
    if (result === "empty") {
      setMessage({ text: "A text can’t be empty. Hide it instead.", canUndo: false });
    }
    if (typeof result === "string") return false;
    return edit("text", (now) => setContent(now, id, result.html)) !== null;
  }

  function togglePreview() {
    setPreview(!preview);
    setSelected(null);
    setSheetOpen(false);
    setMessage(null);
  }

  function openPanel(next: Tab) {
    setTab(next);
    if (isSmall) setSheetOpen(true);
    else setPanelOpen(true);
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (preview) togglePreview();
      else if (sheetOpen) setSheetOpen(false);
      else setSelected(null);
    } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
      // A field being typed in has an undo of its own.
      if ((event.target as Element | null)?.closest?.("input:not([type=color]), textarea")) return;
      event.preventDefault();
      if (!preview) goBack();
    }
  }

  const onKey = useEffectEvent(handleKey);
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);

  useEffect(() => {
    if (sheetOpen) closeSheet.current?.focus();
  }, [sheetOpen]);

  // These edits would be lost. Any others are still saved after leaving.
  const isStuck = saving.state.status === "conflict" || saving.state.status === "refused";

  const isEmpty = site.sections.every(({ hidden }) => hidden);

  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[3.5rem_auto_minmax(0,1fr)_auto] overflow-hidden">
      <header className="flex items-center gap-2 border-b border-line bg-surface px-3 desk:grid desk:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] desk:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Logo
            href="/dashboard"
            aria-label="Folio, your sites"
            onNavigate={(event) => {
              if (!isStuck) return;
              event.preventDefault();
              setAsking("leave");
            }}
          />
          <div className="min-w-0 border-l border-line-strong pl-3 text-[0.8125rem] leading-tight">
            <h1 className="ph-no-capture truncate font-medium">{site.info.title}</h1>
            <p role="status" className="truncate text-muted">{saveWords[saving.state.status]}</p>
          </div>
        </div>
        <div className="flex gap-0.5 rounded-control bg-raised p-0.5 max-desk:hidden" role="group" aria-label="Page width">
          <IconButton icon="desktop" label="Desktop" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} />
          <IconButton icon="phone" label="Phone" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} />
        </div>
        <div className="flex items-center justify-end gap-2">
          {!preview && (
            <IconButton icon="undo" label="Undo" off={!canUndo} onClick={goBack}>
              <span className="max-desk:hidden">Undo</span>
            </IconButton>
          )}
          <Button variant="secondary" className="desk:min-h-9" onClick={togglePreview}>
            {preview ? "Exit preview" : "Preview"}
          </Button>
          {!preview && (
            <IconButton
              icon="panel"
              label={panelOpen ? "Hide the panel" : "Show the panel"}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen(!panelOpen)}
              className="max-desk:hidden"
            />
          )}
        </div>
      </header>

      <SaveProblem state={saving.state} onLoadLatest={() => setAsking("load")} />

      <div className="flex min-h-0 *:first:flex-1">
        <Canvas
          html={canvas}
          site={shown}
          device={device}
          fill={isSmall}
          preview={preview}
          selected={selected}
          onSelect={setSelected}
          onText={finishText}
          onKey={handleKey}
          toolbar={(details, onEditText) =>
            selected && (
              <Toolbar
                key={`${selected.kind}-${selected.id}`}
                site={site}
                selected={selected}
                details={details}
                edit={edit}
                sections={sections}
                onSelect={setSelected}
                onEditText={onEditText}
              />
            )
          }
        >
          {isEmpty && (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-bg p-6 text-center">
              <h2 className="text-heading">Nothing on the page</h2>
              <p className="max-w-xs text-soft">Every section is hidden or deleted.</p>
              {!preview && (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {canUndo && <Button onClick={goBack}>Undo</Button>}
                  {site.sections.length > 0 && (
                    <Button variant="secondary" onClick={() => openPanel("sections")}>
                      Show hidden sections
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </Canvas>

        {!preview && (
          <aside
            aria-label="Look and sections"
            className={`flex shrink-0 flex-col bg-surface duration-500 ease-settle max-desk:fixed max-desk:inset-x-0 max-desk:bottom-0 max-desk:z-50 max-desk:h-[56dvh] max-desk:rounded-t-card max-desk:border-t max-desk:border-line-strong desk:w-75 desk:border-l desk:border-line ${
              sheetOpen
                ? "max-desk:transition-transform"
                : "max-desk:pointer-events-none max-desk:invisible max-desk:translate-y-full max-desk:transition-[translate,visibility]"
            } ${panelOpen ? "" : "desk:hidden"}`}
          >
            <div className="flex items-center gap-1 border-b border-line p-2">
              <div className="flex-1">
                <Segments label="Panel" options={tabs} value={tab} onChange={setTab} />
              </div>
              <IconButton
                ref={closeSheet}
                icon="close"
                label="Close"
                onClick={() => setSheetOpen(false)}
                className="desk:hidden"
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10">
              {tab === "look" ? (
                <LookPanel theme={shown.theme} edit={edit} onTryAccent={setTriedAccent} />
              ) : (
                <SectionsPanel
                  site={site}
                  selected={selected}
                  edit={edit}
                  sections={sections}
                  onSelect={setSelected}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {!preview && (
        <nav aria-label="Editor panels" className="grid grid-cols-2 gap-2 border-t border-line bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] desk:hidden">
          {tabs.map(([id, name]) => (
            <Button key={id} variant="secondary" onClick={() => openPanel(id)}>
              {name}
            </Button>
          ))}
        </nav>
      )}

      {asking && (
        <Confirm
          title={asking === "load" ? "Load the latest version?" : "Leave without saving?"}
          action={asking === "load" ? "Load the latest" : "Leave"}
          onClose={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            // `OpenEditor` then brings the latest, now or when the editor is opened again.
            saving.stop();
            if (asking === "leave") router.push("/dashboard");
          }}
        >
          The edits you made here since the last save will be lost.
        </Confirm>
      )}
      <Toast message={message} onUndo={goBack} onClose={() => setMessage(null)} />
    </div>
  );
}
