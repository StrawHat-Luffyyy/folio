import { useEffect, useEffectEvent } from "react";
import { Icon } from "@/components/icons";

export type Message = {
  text: string;
  canUndo: boolean;
  /** Until another message takes its place, such as while something is going on. */
  stays?: boolean;
};

/** One short message at a time. Always in the page, so screen readers hear each new one. */
export function Toast({
  message,
  onUndo,
  onClose,
}: {
  message: Message | null;
  onUndo: () => void;
  onClose: () => void;
}) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!message || message.stays) return;
    const timer = setTimeout(() => close(), message.canUndo ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-34 z-60 flex justify-center desk:bottom-6"
    >
      {message && (
        <div className="settle-step lit pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-raised px-5 text-sm">
          <p className="py-2">{message.text}</p>
          {message.canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 font-medium transition-colors hover:text-soft"
            >
              <Icon name="undo" />
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
