"use client";

import { useEffect } from "react";

/**
 * Plays each section's entrance once, as it scrolls in. Anything marked `data-arrive` that is
 * still below the fold waits out of sight. sheet.css has the movement. Without JavaScript
 * everything is simply there.
 */
export function Arrivals() {
  useEffect(() => {
    const fold = innerHeight * 0.86;
    const waiting = [...document.querySelectorAll<HTMLElement>("[data-arrive]")].filter(
      (element) => element.getBoundingClientRect().top > fold,
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.arrive = "";
          observer.unobserve(entry.target);
        }
      },
      // Everything above counts as seen, so a jump down the page leaves no gaps behind.
      { rootMargin: "1000000px 0px -14% 0px" },
    );
    for (const element of waiting) {
      element.dataset.arrive = "waiting";
      observer.observe(element);
    }
    return () => {
      observer.disconnect();
      for (const element of waiting) element.dataset.arrive = "";
    };
  }, []);
  return null;
}
