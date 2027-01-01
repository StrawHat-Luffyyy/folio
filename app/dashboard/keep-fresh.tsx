"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { savedRevision, subscribe } from "@/components/editor/open-sites";

/** Loads the list again when it's older than what this tab has saved, as after going Back. */
export function KeepFresh({ sites }: { sites: { id: string; revision: number }[] }) {
  const router = useRouter();
  const isOld = useSyncExternalStore(
    subscribe,
    () => sites.some(({ id, revision }) => savedRevision(id) > revision),
    () => false,
  );
  useEffect(() => {
    if (isOld) router.refresh();
  }, [isOld, sites, router]);
  return null;
}
