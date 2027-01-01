"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState } from "react";
import { Button } from "@/components/button";
import { Icon } from "@/components/icons";
import { reportError } from "@/lib/analytics/client";
import { copySample } from "./actions";

export function CopySample() {
  const [problem, copy, isPending] = useActionState(async () => {
    try {
      await copySample();
      return null;
    } catch (error) {
      // Opening the new site works by throwing too.
      unstable_rethrow(error);
      reportError(error);
      return "That didn’t work. Try again in a moment.";
    }
  }, null);

  return (
    <form action={copy} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button type="submit" variant="secondary" disabled={isPending}>
        <Icon name="plus" />
        {isPending ? "Copying…" : "Copy the sample portfolio"}
      </Button>
      <p role="status" className="text-sm text-soft empty:hidden">
        {problem}
      </p>
    </form>
  );
}
