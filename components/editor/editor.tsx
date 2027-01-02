"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { EditsLeft } from "@/components/billing/edits-left";
import { Paywall } from "@/components/billing/paywall";
import { Button } from "@/components/button";
import { Confirm } from "@/components/confirm";
import { Logo } from "@/components/logo";
import { usePublish } from "@/components/publish/use-publish";
import type { Plan } from "@/lib/billing/plan";
import { MAX_UNDO, type Autosave, type History } from "@/lib/site/autosave";
import type { Build } from "@/lib/site/build";
import { deleteSection, setSectionHidden, type Change } from "@/lib/site/change";
import { duplicateSection, setContent, stepSection } from "@/lib/site/edit";
import type { Publication } from "@/lib/site/store";
import { SiteError, type Site } from "@/lib/site/types";
import { BuildSketch, sketchOf } from "./build-sketch";
import { Canvas, type Device } from "./canvas";
import type { Selected, TextResult } from "./canvas-dom";
import { buildWords, ChatPanel } from "./chat-panel";
import { IconButton, Segments } from "./icon-button";
import { LookPanel } from "./look-panel";
import { finishTyping, keepStyles } from "./open-sites";
import { SaveProblem, saveWords } from "./save-status";
import { SectionsPanel } from "./sections-panel";
import { TextPanel } from "./text-panel";
import { Toast, type Message } from "./toast";
import { Toolbar } from "./toolbar";
import { useAutosave } from "./use-autosave";
import { isLocked, useBuild, type BuildState } from "./use-build";
import { useChat } from "./use-chat";
import { useImageUpload, type ImagePlace } from "./use-image-upload";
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

/** Shows a change on the page without keeping it. Null goes back. */
export type Try = (change: ((site: Site) => Change) | null) => void;

type Tab = "look" | "text" | "sections";
const tabs = [["look", "Look"], ["text", "Text"], ["sections", "Sections"]] as const;

// The same width as --breakpoint-desk.
const smallScreen = "(width < 56.25rem)";
/** With both panels open, this leaves too little of the page. */
const narrowScreen = "(width < 75rem)";

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** A panel beside the page, or on a phone a sheet over its lower half. */
const panelClasses = (isOpen: boolean) =>
  `flex shrink-0 flex-col bg-surface duration-500 ease-settle max-desk:fixed max-desk:inset-x-0 max-desk:bottom-0 max-desk:z-50 max-desk:h-[56dvh] max-desk:rounded-t-card max-desk:border-t max-desk:border-line-strong ${
    isOpen
      ? "max-desk:transition-transform"
      : "max-desk:pointer-events-none max-desk:invisible max-desk:translate-y-full max-desk:transition-[translate,visibility]"
  }`;

export function Editor({
  siteId,
  revision,
  history,
  canvas,
  styles: firstStyles,
  build,
  isRunning,
  publication,
  plan,
  used: usedBefore,
  unsaved,
}: {
  siteId: string;
  /** The saved revision this starts from. */
  revision: number;
  /** The saved page and what Undo goes back to. */
  history: History;
  /** The page's first HTML, from `renderCanvas`. */
  canvas: string;
  /** CSS the page needs besides that, from when the editor was left with unsaved edits. */
  styles?: string;
  /** How far the AI build is, if the AI made this site. */
  build: Build | null;
  /** That build can still save, such as when the page was reloaded while it ran. */
  isRunning: boolean;
  publication: Publication;
  plan: Plan;
  /** AI edits this month, when the page was loaded. */
  used: number;
  /** Carries on with this one's edits, which `history` has too. */
  unsaved?: Autosave;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<Message | null>(null);
  const saving = useAutosave(siteId, revision, history, canvas, unsaved);
  const { site, past, adopt, canUndo, apply, undo } = useSite(siteId, history, saving.autosave.change, (text) =>
    setMessage({ text, canUndo: false }),
  );
  // The newest count wins, also when it is lower: a new month starts at zero, and a failed edit is given back.
  const [used, setUsed] = useState(usedBefore);
  const [loaded, setLoaded] = useState(usedBefore);
  if (loaded !== usedBefore) {
    setLoaded(usedBefore);
    setUsed(usedBefore);
  }
  /** The plan that has no AI edits left, while the paywall says so. */
  const [limit, setLimit] = useState<Plan | null>(null);
  const [asking, setAsking] = useState<"load" | "leave" | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [tried, setTried] = useState<{ change: (site: Site) => Change } | null>(null);
  const tryOut: Try = useCallback((change) => setTried(change && { change }), []);
  const [device, setDevice] = useState<Device>("desktop");
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<Tab>("look");
  /** Null until someone opens or closes it. */
  const [panelWish, setPanelOpen] = useState<boolean | null>(null);
  /** On a phone the panels are sheets, closed until someone asks for one. */
  const [sheet, setSheet] = useState<"chat" | "panel" | null>(null);
  const sheetOpen = sheet !== null;
  const closeChat = useRef<HTMLButtonElement>(null);
  const closePanel = useRef<HTMLButtonElement>(null);
  const isSmall = useMedia(smallScreen);
  const isNarrow = useMedia(narrowScreen);
  const panelOpen = panelWish ?? !isNarrow;
  const [styles, setStyles] = useState(firstStyles);

  function addStyles(css: string) {
    setStyles(css);
    keepStyles(siteId, css);
  }

  const { state: building, carryOn } = useBuild(siteId, build, isRunning, {
    prepare: () => saving.autosave.settle(),
    onResumed({ site, revision, past, css }) {
      const history = { site, past };
      saving.autosave.adopt(revision, history);
      adopt(history);
      addStyles(css);
    },
    onSaved({ site: next, revision: nextRevision, css }, isFirst) {
      const { site: before, past } = saving.autosave.history;
      // The server keeps the same step, so that Undo goes back to edits made before continuing.
      const steps = isFirst && past.length > 0 ? [...past, before].slice(-MAX_UNDO) : past;
      const history = { site: next, past: steps };
      saving.autosave.adopt(nextRevision, history);
      adopt(history);
      addStyles(css);
      // Scrolls to what was just written.
      const added = next.sections.at(-1);
      if (added) setSelected({ kind: "section", id: added.id, reveal: true });
    },
    onEnd() {
      setSelected(null);
    },
    onUsed: setUsed,
    onLimit: setLimit,
  });
  const chat = useChat(siteId, {
    autosave: saving.autosave,
    apply(...change) {
      setMessage(null);
      return apply(...change);
    },
    onStyles: addStyles,
    onUsed: setUsed,
    onLimit: setLimit,
  });
  const isBuilding = building?.status === "building";
  /** The page can only be looked at, either because someone asked or because the AI is writing it. */
  const locked = isLocked(building);
  const readOnly = preview || locked;

  const shown = useMemo(() => {
    try {
      return tried ? tried.change(site).site : site;
    } catch (error) {
      // What it was about to change can be gone by now.
      if (error instanceof SiteError) return site;
      throw error;
    }
  }, [site, tried]);

  const edit: Edit = (kind, change, text) => {
    setMessage(null);
    setTried(null);
    const next = apply(kind, change);
    if (next && text) setMessage({ text, canUndo: true });
    return next;
  };

  const images = useImageUpload(siteId, { edit, locked, onMessage: setMessage, onSelect: setSelected });

  function addFiles(place: ImagePlace, files: File[]) {
    if (files.length > 1) setMessage({ text: "Add one image at a time.", canUndo: false });
    else void images.upload(place, files[0]);
  }

  // A file dropped beside the page would open in the editor's place.
  useEffect(() => {
    const refuse = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", refuse);
    window.addEventListener("drop", refuse);
    return () => {
      window.removeEventListener("dragover", refuse);
      window.removeEventListener("drop", refuse);
    };
  }, []);

  function continueBuild() {
    // Its Undo would change the page while the server does.
    setMessage(null);
    carryOn();
  }

  function goBack() {
    if (locked) return;
    setMessage(null);
    setTried(null);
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
    setSheet(null);
    setMessage(null);
  }

  function openPanel(next: Tab) {
    setTab(next);
    if (isSmall) setSheet("panel");
    else setPanelOpen(true);
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (preview) togglePreview();
      else if (sheetOpen) setSheet(null);
      else if (!locked) setSelected(null);
    } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
      // A field being typed in has an undo of its own.
      if ((event.target as Element | null)?.closest?.("input:not([type=color]), textarea")) return;
      event.preventDefault();
      if (!readOnly) goBack();
    }
  }

  const onKey = useEffectEvent(handleKey);
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    // Not on the document: React listens there too, so a field could not keep a key to itself.
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  useEffect(() => {
    if (sheet) (sheet === "chat" ? closeChat : closePanel).current?.focus();
  }, [sheet]);

  // These edits would be lost. Any others are still saved after leaving.
  const isStuck = saving.state.status === "conflict" || saving.state.status === "refused";

  const isEmpty = site.sections.every(({ hidden }) => hidden);

  const isLive = publication.publishedRevision !== null;
  const isChanged = publication.publishedRevision !== saving.revision || saving.state.status !== "saved";
  const publishing = usePublish({
    siteId,
    title: site.info.title,
    plan,
    publication,
    async prepare() {
      // A text that is still being typed is on the page already, so it should go live too.
      finishTyping();
      if (await saving.autosave.settle()) return saving.autosave.revision;
      setMessage({ text: "Your last edits aren’t saved yet, so nothing was published.", canUndo: false });
      return null;
    },
    onMessage: (text) => setMessage({ text, canUndo: false }),
  });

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
            <p role="status" className="truncate text-muted">
              {/* A phone has room for one of the two. */}
              <span className={saving.state.status === "saved" ? "max-desk:hidden" : ""}>
                {saveWords[saving.state.status]}
                {saving.state.status === "saved" && " · "}
              </span>
              {saving.state.status === "saved" && (!isLive ? "Draft" : isChanged ? "Unpublished changes" : "Live")}
            </p>
          </div>
        </div>
        <div className="flex gap-0.5 rounded-control bg-raised p-0.5 max-desk:hidden" role="group" aria-label="Page width">
          <IconButton icon="desktop" label="Desktop" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} />
          <IconButton icon="phone" label="Phone" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} />
        </div>
        <div className="flex items-center justify-end gap-2">
          {/* Where there's no room for it, it's above the chat. */}
          {!preview && <EditsLeft plan={plan} used={used} siteId={siteId} className="mr-2 max-[75rem]:hidden" />}
          {!preview && (
            <IconButton icon="undo" label="Undo" off={!canUndo || locked} onClick={goBack}>
              <span className="max-desk:hidden">Undo</span>
            </IconButton>
          )}
          {/* On a phone there's only room for the icon. */}
          {!preview && <IconButton icon="eye" label="Preview" off={locked} onClick={togglePreview} className="desk:hidden" />}
          <Button
            variant="secondary"
            className={`disabled:opacity-35 desk:min-h-9 ${preview ? "" : "max-desk:hidden"}`}
            disabled={locked}
            onClick={togglePreview}
          >
            {preview ? "Exit preview" : "Preview"}
          </Button>
          {!preview && (
            <Button
              variant={isLive && !isChanged ? "secondary" : "primary"}
              className="disabled:opacity-35 desk:min-h-9"
              disabled={locked || publishing.isPublishing || isStuck}
              onClick={isLive && !isChanged ? () => publishing.share(site.info.title) : publishing.publish}
            >
              {publishing.isPublishing ? (
                "Publishing…"
              ) : isLive && !isChanged ? (
                "Share"
              ) : (
                <span>
                  Publish
                  {isLive && <span className="max-desk:hidden"> changes</span>}
                </span>
              )}
            </Button>
          )}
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

      <div className="flex min-h-0">
        {!preview && (
          <aside aria-label="Chat" className={`${panelClasses(sheet === "chat")} desk:w-80 desk:border-r desk:border-line`}>
            <div className="flex min-h-14 items-center justify-between border-b border-line py-2 pr-2 pl-4">
              <h2 className="text-sm font-medium">Chat</h2>
              <EditsLeft plan={plan} used={used} siteId={siteId} className="ml-auto pr-2 min-[75rem]:hidden" />
              <IconButton ref={closeChat} icon="close" label="Close" onClick={() => setSheet(null)} className="desk:hidden" />
            </div>
            <ChatPanel
              building={building}
              onContinue={continueBuild}
              chat={chat}
              site={site}
              past={past}
              selected={selected}
              onClear={() => setSelected(null)}
            />
          </aside>
        )}
        <Canvas
          html={canvas}
          styles={styles}
          site={shown}
          building={isBuilding}
          device={device}
          fill={isSmall}
          preview={readOnly}
          selected={selected}
          onSelect={setSelected}
          onText={finishText}
          onFiles={addFiles}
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
                onStyle={() => openPanel("text")}
                isUploading={images.isUploading}
                onImage={images.upload}
              />
            )
          }
        >
          {isEmpty && building && building.status !== "done" && (
            <BuildStart state={building} site={site} isWaiting={chat.isWaiting} onContinue={continueBuild} />
          )}
          {isEmpty && (!building || building.status === "done") && (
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
            aria-label="Look, text and sections"
            inert={locked}
            className={`${panelClasses(sheet === "panel")} desk:w-75 desk:border-l desk:border-line inert:*:opacity-35 ${panelOpen ? "" : "desk:hidden"}`}
          >
            <div className="flex items-center gap-1 border-b border-line p-2">
              <div className="flex-1">
                <Segments label="Panel" options={tabs} value={tab} onChange={setTab} />
              </div>
              <IconButton
                ref={closePanel}
                icon="close"
                label="Close"
                onClick={() => setSheet(null)}
                className="desk:hidden"
              />
            </div>
            <div key={tab} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-10">
              {tab === "look" ? (
                <LookPanel theme={site.theme} shownAccent={shown.theme.colors.accent} edit={edit} onTry={tryOut} />
              ) : tab === "text" ? (
                <TextPanel
                  key={selected?.kind === "element" ? selected.id : ""}
                  site={site}
                  id={selected?.kind === "element" ? selected.id : null}
                  edit={edit}
                  onTry={tryOut}
                />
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
        <nav aria-label="Editor panels" className="grid grid-cols-4 gap-2 border-t border-line bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] desk:hidden">
          {building && building.status !== "done" && (
            // The chat says it too, but on a phone it is closed.
            <p className="col-span-4 truncate px-1 pt-1 text-center text-sm text-soft">{buildWords(building)}</p>
          )}
          <Button variant="secondary" className="px-2" onClick={() => setSheet("chat")}>Chat</Button>
          {tabs.map(([id, name]) => (
            <Button key={id} variant="secondary" disabled={locked} className="px-2 disabled:opacity-35" onClick={() => openPanel(id)}>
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
            saving.autosave.stop();
            if (asking === "leave") router.push("/dashboard");
          }}
        >
          The edits you made here since the last save will be lost.
        </Confirm>
      )}
      {limit && <Paywall reason="ai_edits" plan={limit} back={siteId} onClose={() => setLimit(null)} />}
      {publishing.dialogs}
      <Toast message={message} onUndo={goBack} onClose={() => setMessage(null)} />
    </div>
  );
}

/** Over the page while it is still empty. The phone has no open chat, so the button is here too. */
function BuildStart({
  state,
  site,
  isWaiting,
  onContinue,
}: {
  state: BuildState;
  site: Site;
  isWaiting: boolean;
  onContinue: () => void;
}) {
  const sketch = state.status === "building" && sketchOf(state, site);
  if (sketch) {
    return (
      <div className="absolute inset-0 flex flex-col items-center gap-3 bg-bg p-4 desk:p-6 desk:pb-4">
        <BuildSketch sketch={sketch} />
        {/* On a phone the line is under the page already. */}
        <p className="animate-pulse text-sm text-soft max-desk:hidden">{buildWords(state)}</p>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-bg p-6 text-center">
      <h2 className={`text-heading ${state.status === "building" ? "animate-pulse" : ""}`}>
        {state.status === "building" ? "Building your page" : "The build stopped"}
      </h2>
      <p className="max-w-xs text-soft">{state.message ?? buildWords(state)}</p>
      {state.status === "failed" && (
        <Button className="mt-2 disabled:opacity-35 desk:hidden" disabled={isWaiting} onClick={onContinue}>
          {state.build.brief ? "Continue" : "Try again"}
        </Button>
      )}
    </div>
  );
}
