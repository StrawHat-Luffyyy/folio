import type { Site } from "./types";

/*
 * Decides when the editor saves and what it sends. It knows nothing about React or the network,
 * so every case can be tested. The server's half is `saveSite` in store.ts.
 */

/** How many edits Undo goes back, and so how many earlier versions are kept. */
export const MAX_UNDO = 20;

/** Each edit is one step: the page as it was before it. Oldest first. */
export type History = { site: Site; past: Site[] };

export type Save = {
  siteId: string;
  /** Names this save, so that sending it twice saves it once. */
  saveId: string;
  /** The saved revision these changes were made on. */
  revision: number;
  draft: Site;
  /** How many of the saved undo steps are gone, from the newest. */
  undone: number;
  /** The undo steps that came after those. */
  added: Site[];
};

export type SaveResult =
  | { status: "saved"; revision: number }
  /** The site was saved from somewhere else in the meantime. */
  | { status: "conflict" }
  | { status: "signed-out" }
  /** Sending the same again won't help. */
  | { status: "refused"; reason: string };

export type SaveState =
  | { status: "saved" | "saving" | "retrying" | "signed-out" | "conflict" | "stopped" }
  | { status: "refused"; reason: string };

/** Long enough that a few quick edits become one save. */
const PAUSE = 1000;
const FIRST_RETRY = 2000;
const LONGEST_RETRY = 30_000;

export type Autosave = ReturnType<typeof createAutosave>;

export function createAutosave({
  siteId,
  revision,
  history,
  send,
  onChange = () => {},
}: {
  siteId: string;
  revision: number;
  /** What is saved already. */
  history: History;
  send: (save: Save) => Promise<SaveResult>;
  onChange?: () => void;
}) {
  let saved = history;
  let latest = history;
  let state: SaveState = { status: "saved" };
  /** Kept until there's an answer. It may have been saved, so a retry has to be the same save. */
  let unanswered: { save: Save; history: History } | null = null;
  let isSending = false;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waiting: ((isSaved: boolean) => void)[] = [];

  function show(next: SaveState) {
    // Also when it stays the same, such as when sending again didn't work either.
    if (next.status !== "saving") {
      waiting.forEach((answer) => answer(next.status === "saved"));
      waiting = [];
    }
    if (next.status === state.status && next.status !== "refused") return;
    state = next;
    onChange();
  }

  const isOver = () => state.status === "conflict" || state.status === "stopped";

  function sendIn(wait: number) {
    clearTimeout(timer);
    timer = setTimeout(sendNow, wait);
  }

  async function sendNow() {
    clearTimeout(timer);
    if (isSending || isOver()) return;
    if (!unanswered) {
      const steps = changedSteps(saved, latest);
      if (!steps) return show({ status: "saved" });
      const save = { siteId, saveId: crypto.randomUUID(), revision, draft: latest.site, ...steps };
      unanswered = { save, history: latest };
      show({ status: "saving" });
    }

    const sending = unanswered;
    isSending = true;
    const result = await send(sending.save).catch(() => null);
    // The server's own page took its place in the meantime.
    if (unanswered !== sending) return;
    isSending = false;
    if (isOver()) return;

    if (!result) {
      show({ status: "retrying" });
      sendIn(Math.min(FIRST_RETRY * 2 ** failures++, LONGEST_RETRY));
      return;
    }
    failures = 0;
    if (result.status === "saved") {
      revision = result.revision;
      saved = sending.history;
      unanswered = null;
      if (changedSteps(saved, latest)) {
        show({ status: "saving" });
        sendIn(0);
      } else {
        show({ status: "saved" });
      }
      // Others may be waiting for the new revision, even if the status is the same.
      onChange();
    } else {
      // Signing in again can still save this one. A refused one is given up.
      if (result.status === "refused") unanswered = null;
      show(result);
    }
  }

  return {
    get state() {
      return state;
    },
    /** The page with every edit, saved or not. */
    get history() {
      return latest;
    },
    /** The newest one saved from here. */
    get revision() {
      return revision;
    },
    /** Takes the page after an edit or an undo, and saves it after a short pause. */
    change(next: History) {
      latest = next;
      if (isSending || isOver() || state.status === "retrying" || state.status === "signed-out") return;
      show({ status: "saving" });
      sendIn(PAUSE);
    },
    /** Saves without waiting, such as when the tab is hidden or the connection is back. */
    flush() {
      if (state.status !== "saved" && state.status !== "refused") void sendNow();
    },
    /** Saves now, and says whether everything is saved. */
    settle(): Promise<boolean> {
      this.flush();
      if (state.status !== "saving" && !isSending) return Promise.resolve(state.status === "saved");
      return new Promise((answer) => waiting.push(answer));
    },
    /** Takes over a page the server changed and saved itself, as it does while the AI builds. */
    adopt(newRevision: number, next: History) {
      if (isOver()) return;
      clearTimeout(timer);
      unanswered = null;
      isSending = false;
      failures = 0;
      revision = newRevision;
      saved = latest = next;
      show({ status: "saved" });
      onChange();
    },
    /** Gives up what isn't saved. */
    stop() {
      clearTimeout(timer);
      show({ status: "stopped" });
    },
  };
}

/** How the undo steps changed since the last save, or null if there's nothing to save. */
function changedSteps(saved: History, latest: History): Pick<Save, "undone" | "added"> | null {
  const before = saved.past;
  const after = latest.past;
  const left = new Set(after);
  let undone = 0;
  while (undone < before.length && !left.has(before[before.length - 1 - undone])) undone++;
  const known = new Set(before);
  const added = after.filter((step) => !known.has(step));

  // The server drops the oldest steps only to make room. Any others that are gone, such as when an
  // edit pushed one out and was then undone, take sending the whole list.
  const result = [...before.slice(0, before.length - undone), ...added].slice(-MAX_UNDO);
  if (result.length !== after.length) return { undone: before.length, added: after };
  if (undone || added.length) return { undone, added };
  // With the steps pushed out, undoing everything can still end on a different page.
  return JSON.stringify(saved.site) === JSON.stringify(latest.site) ? null : { undone, added };
}
