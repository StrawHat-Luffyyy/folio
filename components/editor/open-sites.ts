import type { Autosave } from "@/lib/site/autosave";

/*
 * The sites opened in this tab, and how far each is saved. Going Back, or opening a site again, can
 * bring up a page the router kept from before the last save. This is how the editor and the
 * dashboard notice.
 */

const open = new Map<string, Autosave>();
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

/** Tries a waiting save again now. */
export const flush = (siteId: string) => open.get(siteId)?.flush();

export function register(siteId: string, autosave: Autosave) {
  const before = open.get(siteId);
  if (before === autosave) return;
  // One site has one editor in a tab. The one that comes later started from what was saved.
  before?.stop();
  open.set(siteId, autosave);
  listen();
  notify();
}

/** The newest revision saved from this tab, or -1 if the site wasn't opened here. */
export const savedRevision = (siteId: string) => open.get(siteId)?.revision ?? -1;

export function saveStatus(siteId: string) {
  return open.get(siteId)?.state.status ?? "saved";
}

/** These outlive the editor, because a save can still be on its way after leaving it. */
function listen() {
  if (isListening) return;
  isListening = true;
  const flushAll = () => open.forEach((autosave) => autosave.flush());
  window.addEventListener("online", flushAll);
  window.addEventListener("focus", flushAll);
  document.addEventListener("visibilitychange", flushAll);
  window.addEventListener("beforeunload", (event) => {
    // One listener for both, because the browser runs several in the order they were added.
    lastCalls.forEach((lastCall) => lastCall());
    flushAll();
    const isSaved = ({ state }: Autosave) => state.status === "saved" || state.status === "stopped";
    if (![...open.values()].every(isSaved)) event.preventDefault();
  });
}
