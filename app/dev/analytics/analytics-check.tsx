"use client";

import { useState } from "react";
import { getVisitorId, track } from "@/lib/analytics/client";
import { sendServerEvent, throwServerError } from "./actions";

const checks = [
  {
    label: "Send browser event",
    result: "Sent test_event with origin “browser”.",
    run: () => track("test_event", { origin: "browser" }),
  },
  {
    label: "Send server event",
    result: "Sent test_event with origin “server”.",
    run: () => sendServerEvent(getVisitorId()),
  },
  {
    label: "Throw browser error",
    result: "Threw an error in the browser.",
    run: () => {
      // Thrown outside React, so PostHog has to catch it by itself.
      setTimeout(() => {
        throw new Error("Folio test error from the browser");
      });
    },
  },
  {
    label: "Throw server error",
    result: "Threw an error in a server action.",
    run: () => throwServerError().catch(() => {}),
  },
];

export default function AnalyticsCheck() {
  const [log, setLog] = useState<string[]>([]);

  return (
    <main className="min-h-dvh bg-[#F3F7F2] px-6 py-16 text-[#0B1A12]">
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-medium tracking-tight">Analytics check</h1>
        <p className="mt-2 text-[#334A3C]">
          Each button sends one thing to PostHog. Events show up under Activity
          and errors under Error tracking, usually within a minute.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {checks.map(({ label, result, run }) => (
            <button
              key={label}
              type="button"
              onClick={async () => {
                await run();
                const time = new Date().toLocaleTimeString();
                setLog((lines) => [`${time}  ${result}`, ...lines]);
              }}
              className="rounded-full border border-[#DCE6DB] bg-white px-5 py-2.5 text-sm font-semibold hover:border-[#1D7A42] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#1D7A42]"
            >
              {label}
            </button>
          ))}
        </div>
        <ul aria-live="polite" className="mt-8 grid gap-2 text-sm text-[#334A3C]">
          {log.length === 0 && <li>Nothing sent yet.</li>}
          {log.map((line, i) => (
            <li key={log.length - i}>{line}</li>
          ))}
        </ul>
      </div>
    </main>
  );
}
