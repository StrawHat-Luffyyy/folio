import { useSyncExternalStore } from "react";
import { z } from "zod";
import { targetShape } from "@/lib/site/ask";

/*
 * What was asked in the chat and what came of it. It stays in this browser tab: a refresh keeps it,
 * and closing the tab forgets it.
 */

const about = z.object({
  id: z.string(),
  target: targetShape,
  /** What the target was called when it was asked about. */
  label: z.string(),
  request: z.string(),
});
const entryShape = z.discriminatedUnion("status", [
  about.extend({ status: z.literal("waiting") }),
  about.extend({ status: z.literal("changed"), changes: z.array(z.string()), before: z.string(), after: z.string() }),
  about.extend({ status: z.literal("note"), text: z.string() }),
  about.extend({ status: z.literal("problem"), text: z.string() }),
]);
export type Entry = z.infer<typeof entryShape>;

const NONE: Entry[] = [];
const MAX_ENTRIES = 30;
const key = (siteId: string) => `folio:chat:${siteId}`;
const logs = new Map<string, Entry[]>();
const listeners = new Set<() => void>();

function read(siteId: string): Entry[] {
  const known = logs.get(siteId);
  if (known) return known;
  let log = NONE;
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key(siteId)) ?? "[]");
    if (Array.isArray(stored)) {
      log = stored.flatMap((item): Entry[] => {
        const entry = entryShape.safeParse(item).data;
        if (!entry) return [];
        if (entry.status !== "waiting") return [entry];
        // The page was reloaded before the answer came.
        return [{ ...entry, status: "problem", text: "This stopped when the page was closed." }];
      });
    }
  } catch {
    // Storage is blocked or what's in it makes no sense. The chat starts empty.
  }
  logs.set(siteId, log);
  return log;
}

function write(siteId: string, next: Entry[]) {
  const log = next.slice(-MAX_ENTRIES);
  logs.set(siteId, log);
  try {
    sessionStorage.setItem(key(siteId), JSON.stringify(log));
  } catch {
    // It still works until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

/** Adds an entry, or puts it in place of the one with its id. */
export function putEntry(siteId: string, entry: Entry) {
  const log = read(siteId);
  const isKnown = log.some(({ id }) => id === entry.id);
  write(siteId, isKnown ? log.map((old) => (old.id === entry.id ? entry : old)) : [...log, entry]);
}

export const dropEntry = (siteId: string, id: string) =>
  write(siteId, read(siteId).filter((entry) => entry.id !== id));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useChatLog = (siteId: string) =>
  useSyncExternalStore(subscribe, () => read(siteId), () => NONE);
