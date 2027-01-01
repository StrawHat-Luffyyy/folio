"use client";

import { useEffect } from "react";
import { Button } from "@/components/button";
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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="text-title">Something went wrong</h1>
      <p className="max-w-sm text-soft">
        We’ve been told about it. Try again, and if it keeps happening, come
        back in a few minutes.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
