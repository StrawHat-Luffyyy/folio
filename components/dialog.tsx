"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconButton } from "./editor/icon-button";

/** A window over the page. Escape closes it, and the keyboard stays inside while it's open. */
export function Dialog({
  title,
  onClose,
  hasClose = false,
  className = "w-[min(26rem,calc(100%-2rem))]",
  children,
}: {
  title: string;
  onClose: () => void;
  /** A cross in the corner, for one without a Cancel button. */
  hasClose?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    // The browser picks the first button, which is the cross. React's autoFocus comes too early.
    node?.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => node?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // The page behind has shortcuts of its own.
      onKeyDown={(event) => event.stopPropagation()}
      className={`settle-step lit m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-card border border-line-strong bg-surface p-5 text-fg backdrop:bg-bg/75 sm:p-6 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={id} className="text-heading">
          {title}
        </h2>
        {hasClose && <IconButton icon="close" label="Close" onClick={onClose} className="-mt-2 -mr-2" />}
      </div>
      {children}
    </dialog>
  );
}
