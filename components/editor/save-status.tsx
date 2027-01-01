import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/button";
import type { SaveState } from "@/lib/site/autosave";

/** The line under the site's name. */
export const saveWords: Record<SaveState["status"], string> = {
  saved: "Saved",
  saving: "Saving…",
  retrying: "Not saved. Trying again…",
  "signed-out": "Not saved",
  conflict: "Not saved",
  refused: "Not saved",
  stopped: "Loading…",
};

/** A bar under the header, only for a problem that won't go away by itself. */
export function SaveProblem({ state, onLoadLatest }: { state: SaveState; onLoadLatest: () => void }) {
  return (
    // Always in the page, so screen readers hear a new problem.
    <div role="status" className="min-w-0">
      {state.status === "signed-out" && (
        <Bar
          text="You’re logged out. Your edits are still here, so log in again to save them."
          action={
            <ButtonLink href="/sign-in" target="_blank" className="desk:min-h-9">
              Log in
            </ButtonLink>
          }
        />
      )}
      {state.status === "conflict" && (
        <Bar
          text="This site was changed somewhere else, such as in another tab. Edits made here are no longer saved."
          action={
            <Button className="desk:min-h-9" onClick={onLoadLatest}>
              Load the latest
            </Button>
          }
        />
      )}
      {state.status === "refused" && <Bar text={`Couldn’t save this page. ${state.reason}`} />}
    </div>
  );
}

const Bar = ({ text, action }: { text: string; action?: ReactNode }) => (
  <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line-strong bg-raised px-3 py-2 text-sm desk:px-4">
    <p className="min-w-0 flex-1 basis-60 text-pretty">{text}</p>
    {action}
  </div>
);
