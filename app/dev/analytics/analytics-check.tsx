"use client";

import { useState } from "react";
import { Button } from "@/components/button";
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
    <main className="min-h-dvh px-6 py-16">
      <div className="mx-auto max-w-xl">
        <h1 className="text-title">Analytics check</h1>
        <p className="mt-3 text-soft">
          Each button sends one thing to PostHog. Events show up under Activity
          and errors under Error tracking, usually within a minute.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {checks.map(({ label, result, run }) => (
            <Button
              key={label}
              variant="secondary"
              onClick={async () => {
                await run();
                const time = new Date().toLocaleTimeString();
                setLog((lines) => [`${time}  ${result}`, ...lines]);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <ul aria-live="polite" className="mt-8 grid gap-2 text-sm text-soft">
          {log.length === 0 && <li>Nothing sent yet.</li>}
          {log.map((line, i) => (
            <li key={log.length - i}>{line}</li>
          ))}
        </ul>
      </div>
    </main>
  );
}
