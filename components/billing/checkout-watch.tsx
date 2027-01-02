"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useEffectEvent } from "react";
import { track } from "@/lib/analytics/client";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { CHECKOUT_CLASS, planOf } from "@/lib/billing/plan";

/**
 * Sends `checkout_started` when Clerk's checkout opens. Clerk doesn't tell us, but the checkout has a class
 * of ours, from `lib/clerk-appearance.ts`, so it can be seen coming onto the page.
 */
export function CheckoutWatch({ source }: { source: AnalyticsEvents["checkout_started"]["source"] }) {
  const { has } = useAuth();
  const opened = useEffectEvent(() => {
    // Someone who has Pro already can only be changing it.
    if (!has || planOf(has) === "free") track("checkout_started", { source });
  });
  useEffect(() => {
    let wasOpen = false;
    const observer = new MutationObserver(() => {
      const isOpen = document.querySelector(`.${CHECKOUT_CLASS}`) !== null;
      if (isOpen && !wasOpen) opened();
      wasOpen = isOpen;
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
