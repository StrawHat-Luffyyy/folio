"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./button";

/** Asks before something that can't be undone. Escape and the quiet button both mean no. */
export function Confirm({
  title,
  action,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  /** What the button does, such as "Load the latest". */
  action: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The page behind has shortcuts of its own.
      onKeyDown={(event) => event.stopPropagation()}
      className="settle-step lit m-auto w-[min(26rem,calc(100%-2rem))] rounded-card border border-line-strong bg-surface p-6 text-fg backdrop:bg-bg/75"
    >
      <h2 id="confirm-title" className="text-heading">
        {title}
      </h2>
      <p className="mt-2 text-soft">{children}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={onConfirm}>{action}</Button>
      </div>
    </dialog>
  );
}
