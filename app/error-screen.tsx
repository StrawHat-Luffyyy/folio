"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/analytics/client";

export function ErrorScreen({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // A digest means the error came from the server, which already reported it.
    const fromServer =
      typeof error === "object" && error !== null && "digest" in error;
    if (!fromServer) reportError(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#F3F7F2] px-6 text-center text-[#0B1A12]">
      <h1 className="text-3xl font-medium tracking-tight">
        Something went wrong
      </h1>
      <p className="max-w-sm text-[#334A3C]">
        We’ve been told about it. Try again, and if it keeps happening, come
        back in a few minutes.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-full bg-[#0B1A12] px-5 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1D7A42]"
      >
        Try again
      </button>
    </main>
  );
}
