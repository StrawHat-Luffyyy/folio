"use client";

import { useClerk } from "@clerk/nextjs";
import { useCallback, useSyncExternalStore } from "react";
import { Button } from "./button";

/** Whether Clerk gave up loading. Always false at first, to match the server's HTML. */
function useClerkFailed() {
  const clerk = useClerk();
  const subscribe = useCallback(
    (onChange: () => void) => {
      clerk.on("status", onChange);
      return () => clerk.off("status", onChange);
    },
    [clerk],
  );
  return useSyncExternalStore(
    subscribe,
    () => clerk.status === "error",
    () => false,
  );
}

const block = "rounded-control bg-raised";

/** The form's outline, until Clerk has loaded. If it can't load, says so. */
export function AuthFormLoading({ fields }: { fields: 1 | 2 }) {
  const failed = useClerkFailed();

  if (failed) {
    return (
      <div role="alert" className="flex w-full flex-col items-start gap-5">
        <h1 className="text-screen">This form didn’t load</h1>
        <p className="text-soft">
          Check your connection, or pause any ad blocker for this page, then try again.
        </p>
        <Button onClick={() => location.reload()}>Try again</Button>
      </div>
    );
  }
  return (
    <div role="status" className="w-full motion-safe:animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className={`${block} h-9 w-56`} />
      <div className={`${block} mt-3 h-4 w-64 max-w-full`} />
      <div className="mt-8 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-11 rounded-full bg-raised" />
        ))}
      </div>
      <div className="mt-12 grid gap-6">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i}>
            <div className={`${block} h-3.5 w-24`} />
            <div className={`${block} mt-2 h-11`} />
          </div>
        ))}
      </div>
      <div className="mt-8 h-11 rounded-full bg-raised" />
    </div>
  );
}
