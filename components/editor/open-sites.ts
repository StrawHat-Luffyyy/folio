import type { Autosave } from "@/lib/site/autosave";

/*
 * The sites opened in this tab, and how far each is saved. Going Back, or opening a site again, can
 * bring up a page the router kept from before the last save. This is how the editor and the
 * dashboard notice.
 */

/** An editor's autosave, the page's first HTML it was opened with, and the CSS that came later. */
type OpenSite = { autosave: Autosave; canvas: string; styles?: string };

const open = new Map<string, OpenSite>();
const listeners = new Set<() => void>();
const lastCalls = new Set<() => void>();
let isListening = false;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Call after any change in an autosave. */
export const notify = () => listeners.forEach((listener) => listener());

/** Runs when the page is reloaded or closed, before the last save. Returns how to stop that. */
export function beforeLeaving(lastCall: () => void) {
  lastCalls.add(lastCall);
  return () => void lastCalls.delete(lastCall);
}

/** Keeps a text that is being typed on the page, so that what comes next works on the newest page. */
export const finishTyping = () => lastCalls.forEach((lastCall) => lastCall());

export function register(siteId: string, autosave: Autosave, canvas: string) {
  const before = open.get(siteId)?.autosave;
  if (before === autosave) return;
  // One site has one editor in a tab. The one that comes later started from what was saved.
  before?.stop();
  open.set(siteId, { autosave, canvas });
  listen();
  notify();
}

/** Keeps the CSS for what the AI wrote, in case the editor is left and opened again. */
export function keepStyles(siteId: string, styles: string) {
  const site = open.get(siteId);
  if (site) site.styles = styles;
}

/** The newest revision saved from this tab, or -1 if the site wasn't opened here. */
export const savedRevision = (siteId: string) => open.get(siteId)?.autosave.revision ?? -1;

export function saveStatus(siteId: string) {
  return open.get(siteId)?.autosave.state.status ?? "saved";
}

const isDone = ({ autosave: { state } }: OpenSite) =>
  state.status === "saved" || state.status === "stopped";

/** The site as it was left, if it has edits that aren't saved. */
export function unsavedSite(siteId: string) {
  const site = open.get(siteId);
  return site && !isDone(site) ? site : null;
}

/** These outlive the editor, because a save can still be on its way after leaving it. */
function listen() {
  if (isListening) return;
  isListening = true;
  const flushAll = () => open.forEach(({ autosave }) => autosave.flush());
  window.addEventListener("online", flushAll);
  window.addEventListener("focus", flushAll);
  document.addEventListener("visibilitychange", flushAll);
  window.addEventListener("beforeunload", (event) => {
    // One listener for both, because the browser runs several in the order they were added.
    finishTyping();
    flushAll();
    if (![...open.values()].every(isDone)) event.preventDefault();
  });
}
