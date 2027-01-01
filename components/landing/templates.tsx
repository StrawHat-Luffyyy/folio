"use client";

import { useState } from "react";
import { siteIds, sites, type SiteId } from "./samples";
import { PhoneSheet, Sheet } from "./sheet";

/** The sample sites as leaves of one folio. Choosing one turns it to the front. */
export function Templates() {
  const [current, setCurrent] = useState<SiteId>("landing");
  const front = siteIds.indexOf(current);

  return (
    <section id="templates" className="scroll-mt-10 overflow-x-clip py-24 desk:py-36">
      <div className="wrap grid gap-10 desk:grid-cols-12 desk:items-end desk:gap-0">
        <div className="reveal relative z-4 desk:col-span-4 desk:pb-6">
          <h2 className="text-title text-balance">Designed around you</h2>
          <p className="mt-5 max-w-[24em] text-[1.0625rem] text-pretty text-soft">
            A developer’s portfolio and a coffee app’s landing page shouldn’t look alike. The AI
            designs every page for who it’s for, on desktop and on phones.
          </p>
          <div role="group" aria-label="Sample sites" className="mt-8 grid justify-items-start desk:mt-14">
            {siteIds.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === current}
                onClick={() => setCurrent(id)}
                className="group flex min-h-11 items-center rounded-control py-1 text-[1.75rem] leading-tight font-medium tracking-[-0.04em] text-muted transition-colors duration-300 hover:text-fg aria-pressed:text-fg desk:text-[2.25rem]"
              >
                <span
                  aria-hidden="true"
                  className="mr-0 h-0.5 w-0 bg-fg transition-[width,margin] duration-500 ease-settle group-aria-pressed:mr-3 group-aria-pressed:w-8"
                />
                {sites[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative perspective-[100rem] max-desk:mr-[14%] max-desk:mt-4 desk:col-span-8 desk:pr-[9%] desk:pl-[4%]">
          <p className="sr-only" role="status">
            Showing {sites[current].description}.
          </p>
          <div className="grid">
            {siteIds.map((id, i) => (
              <div
                key={id}
                data-depth={(i - front + siteIds.length) % siteIds.length}
                className="leaf sheet-box col-start-1 row-start-1"
              >
                <Sheet site={sites[id]} />
              </div>
            ))}
          </div>
          <div className="absolute -right-[11%] -bottom-[9%] z-4 grid w-[25%] desk:-right-[1%] desk:-bottom-[12%] desk:w-[19%]">
            {siteIds.map((id) => (
              <div
                key={id}
                className={`col-start-1 row-start-1 transition duration-700 ease-settle ${
                  id === current ? "delay-200" : "translate-y-[6%] opacity-0"
                }`}
              >
                <PhoneSheet site={sites[id]} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
