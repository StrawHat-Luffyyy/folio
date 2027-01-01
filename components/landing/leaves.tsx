"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import still from "@/public/leaves.webp";
import { useReducedMotion } from "./hooks";
import { createSurface } from "./leaves-surface";

/** Where the wave stands when it isn't moving. */
const restAt = 27;
const openMs = 3200;

/** The closing surface. It opens once it's in view, then drifts while anyone can see it. */
export function Leaves({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let surface: ReturnType<typeof createSurface> = null;
    let frame = 0;
    let last = 0;
    // Time only counts while it's on screen, so the wave never jumps.
    let shownMs = 0;

    function tick(now: number) {
      shownMs += last ? Math.min(now - last, 50) : 0;
      last = now;
      const open = 1 - (1 - Math.min(shownMs / openMs, 1)) ** 3;
      surface?.draw(restAt + shownMs / 1000, open);
      frame = requestAnimationFrame(tick);
    }

    // Everything is set up a little before the surface scrolls in.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        nearby.disconnect();
        surface = createSurface(canvas);
        if (!surface) setFailed(true);
        else if (reduced) surface.draw(restAt, 1);
      },
      { rootMargin: "60%" },
    );
    const visible = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(frame);
        last = 0;
        if (entry.isIntersecting && !reduced) frame = requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    const resized = new ResizeObserver(() => {
      if (reduced) surface?.draw(restAt, 1);
    });
    const lost = () => setFailed(true);

    nearby.observe(canvas);
    visible.observe(canvas);
    resized.observe(canvas);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      cancelAnimationFrame(frame);
      nearby.disconnect();
      visible.disconnect();
      resized.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
    };
  }, [reduced]);

  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`}>
      {failed ? (
        <Image src={still} alt="" fill sizes="100vw" className="object-cover object-[62%_50%]" />
      ) : (
        <canvas ref={canvasRef} className="size-full" />
      )}
    </div>
  );
}
