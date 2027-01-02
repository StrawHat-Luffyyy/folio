"use client";

import type { ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";

/** Asks before something that can't be undone. Escape and the quiet button both mean no. */
export function Confirm({
  title,
  action,
  isBusy = false,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  /** What the button does, such as "Load the latest". */
  action: string;
  /** It was confirmed and is going on. */
  isBusy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mt-2 text-soft">{children}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={isBusy} className="disabled:opacity-60" onClick={onConfirm}>
          {isBusy ? "One moment…" : action}
        </Button>
      </div>
    </Dialog>
  );
}
