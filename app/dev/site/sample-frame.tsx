"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";

const widths = { Desktop: "max-w-full", Phone: "max-w-[24.375rem]" };
type Width = keyof typeof widths;

export function SampleFrame() {
  const [width, setWidth] = useState<Width>("Desktop");

  return (
    <section aria-label="Sample portfolio" className="mt-8">
      <div className="flex flex-wrap gap-3">
        {(Object.keys(widths) as Width[]).map((name) => (
          <Button
            key={name}
            variant={name === width ? "primary" : "secondary"}
            aria-pressed={name === width}
            onClick={() => setWidth(name)}
          >
            {name}
          </Button>
        ))}
        <ButtonLink href="/dev/site/page" target="_blank" prefetch={false} variant="secondary">
          Open full page
        </ButtonLink>
      </div>
      {/* Same origin so its fonts and images count as ours. Scripts stay off. */}
      <iframe
        src="/dev/site/page"
        title="Sample portfolio"
        sandbox="allow-same-origin"
        className={`mx-auto mt-5 h-[80dvh] w-full rounded-card border border-line ${widths[width]}`}
      />
    </section>
  );
}
