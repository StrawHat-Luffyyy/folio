"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/button";
import { unsafeExample } from "@/lib/site/unsafe-example";
import { cleanPasted, type PasteResult } from "./actions";

const panel = "mt-2 rounded-card border border-line bg-surface";

export function PasteCheck() {
  const [html, setHtml] = useState(unsafeExample);
  const [result, setResult] = useState<PasteResult>();
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="paste-title" className="mt-20">
      <h2 id="paste-title" className="text-heading">Paste unsafe HTML</h2>
      <p className="mt-2 max-w-xl text-soft">
        It goes through the same filter as every change to a site. Nothing is saved.
      </p>
      <textarea
        aria-label="HTML to clean"
        value={html}
        onChange={(event) => setHtml(event.target.value)}
        spellCheck={false}
        rows={12}
        className={`${panel} mt-5 block w-full p-4 font-mono text-sm`}
      />
      <Button
        className="mt-4"
        disabled={pending || !html.trim()}
        onClick={() => startTransition(async () => setResult(await cleanPasted(html)))}
      >
        {pending ? "Cleaning…" : "Clean it"}
      </Button>

      <div aria-live="polite" className="mt-8">
        {result && "error" in result && <p role="alert">{result.error}</p>}
        {result && "html" in result && (
          <div className="grid gap-6 desk:grid-cols-2">
            <div className="min-w-0">
              <h3>Removed</h3>
              <ul className={`${panel} grid gap-1 p-4 font-mono text-sm break-words text-soft`}>
                {result.removed.length === 0 && <li>Nothing. It was already safe.</li>}
                {result.removed.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="min-w-0">
              <h3>What would be saved</h3>
              <pre className={`${panel} p-4 font-mono text-sm break-words whitespace-pre-wrap`}>
                {result.html}
              </pre>
            </div>
            <div className="min-w-0 desk:col-span-2">
              <h3>How it looks</h3>
              <iframe
                srcDoc={result.page}
                title="Cleaned HTML"
                sandbox="allow-same-origin"
                className={`${panel} h-96 w-full`}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
