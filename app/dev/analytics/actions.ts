"use server";

import { notFound } from "next/navigation";
import { logError, logInfo } from "@/lib/analytics/logger";
import { trackServer } from "@/lib/analytics/server";

// Actions can be called without opening the page, so they check for themselves.
function devOnly() {
  if (process.env.NODE_ENV !== "development") notFound();
}

export async function sendServerEvent(visitorId: string) {
  devOnly();
  logInfo("dev analytics server event sent", { event: "test_event" });
  trackServer(visitorId, "test_event", { origin: "server" });
}

export async function throwServerError() {
  devOnly();
  logError("dev analytics test error thrown");
  throw new Error("Folio test error from the server");
}
