import { useClerk } from "@clerk/nextjs";
import { useEffect, useState, useSyncExternalStore } from "react";
import { save } from "@/app/editor/[siteId]/actions";
import { createAutosave, type Autosave, type History, type Save, type SaveResult } from "@/lib/site/autosave";
import { notify, register, subscribe } from "./open-sites";

/** Saves the page by itself, and at once when the editor or its tab goes away. */
export function useAutosave(
  siteId: string,
  revision: number,
  history: History,
  canvas: string,
  /** One to carry on with, from when the site was left with unsaved edits. */
  unsaved?: Autosave,
) {
  const clerk = useClerk();

  const [autosave] = useState(() => {
    if (unsaved) return unsaved;
    async function send(changes: Save): Promise<SaveResult> {
      const result = await save(changes);
      if (result.status !== "signed-out") return result;
      // After a computer wakes up, the session can look over when it only needs a new token.
      const token = await clerk.session?.getToken({ skipCache: true });
      return token ? save(changes) : result;
    }
    return createAutosave({ siteId, revision, history, send, onChange: notify });
  });

  useEffect(() => {
    register(siteId, autosave, canvas);
    // Edits from before leaving, such as to log in again, can be saved now.
    autosave.flush();
    return () => autosave.flush();
  }, [siteId, autosave, canvas]);

  const state = useSyncExternalStore(
    subscribe,
    () => autosave.state,
    () => autosave.state,
  );
  const savedAs = useSyncExternalStore(
    subscribe,
    () => autosave.revision,
    () => autosave.revision,
  );
  return { state, revision: savedAs, autosave };
}
