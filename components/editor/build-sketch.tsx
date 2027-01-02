import type { CSSProperties } from "react";
import type { Shape, Sketch } from "@/lib/site/build";
import { themeValues } from "@/lib/site/theme";
import type { Site } from "@/lib/site/types";
import type { BuildState } from "./use-build";

const middle: Shape[] = ["list", "text", "cards", "columns"];

/** What the page will be as far as anyone knows: the brief, or the first sketch until that is there. */
export function sketchOf({ build: { brief }, sketch }: BuildState, { theme, info }: Site): Sketch | null {
  if (!brief) return sketch ?? null;
  const last = brief.sections.length - 1;
  const sections = brief.sections.map(({ name }, i) => {
    const drawn = sketch?.sections.find((section) => section.name.toLowerCase() === name.toLowerCase());
    const shape = i === 0 ? "opening" : i === last ? "closing" : (drawn?.shape ?? middle[(i - 1) % middle.length]);
    return { name, shape };
  });
  return { title: info.title, theme, sections };
}

/**
 * The page to come, drawn in its own colors and type. It sets the theme's variables on itself, so in
 * here classes such as `bg-surface` and `border-line` are the site's and not ours.
 */
export function BuildSketch({ sketch: { title, theme, sections } }: { sketch: Sketch }) {
  return (
    <div
      aria-hidden="true"
      style={themeValues(theme) as CSSProperties}
      className="settle-step @container flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-control bg-(--color-page) text-(--color-ink) transition-colors duration-700"
    >
      {sections.map(({ name, shape }, i) => (
        <div
          key={`${i} ${name}`}
          style={{ "--delay": `${200 + i * 300}ms` } as CSSProperties}
          className={`settle-step flex min-h-0 flex-col justify-center gap-[1.5cqw] overflow-hidden px-[5cqw] py-[1.5cqw] transition-colors duration-700 ${
            shape === "opening" ? "flex-[2.2]" : "flex-1 border-t border-line"
          } ${shape === "closing" ? "bg-(--color-accent) text-(--color-on-accent)" : ""}`}
        >
          {shape === "opening" ? (
            <>
              <p className="line-clamp-2 font-(family-name:--font-heading) text-[clamp(1.5rem,6cqw,4.5rem)] leading-[1.05] tracking-tight">
                {title}
              </p>
              <Bar className="w-2/5" />
            </>
          ) : (
            <>
              <p className="truncate font-(family-name:--font-heading) text-[clamp(0.875rem,2.2cqw,1.5rem)] leading-tight">{name}</p>
              <Blocks shape={shape} />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** A line of text that isn't written yet. */
const Bar = ({ className }: { className: string }) => (
  <span className={`block h-[max(0.375rem,0.8cqw)] shrink-0 animate-pulse rounded-full bg-current opacity-20 ${className}`} />
);

function Blocks({ shape }: { shape: Shape }) {
  if (shape === "closing") return <Bar className="w-1/3" />;
  if (shape === "cards") {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-[1.5cqw]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="animate-pulse rounded-(--radius-theme) border border-line bg-surface" />
        ))}
      </div>
    );
  }
  if (shape === "list") {
    return (
      <div className="grid gap-[1cqw]">
        {["w-4/5", "w-3/5", "w-2/3"].map((width) => (
          <Bar key={width} className={width} />
        ))}
      </div>
    );
  }
  const column = (
    <div className="grid flex-1 content-start gap-[1cqw]">
      <Bar className="w-full" />
      <Bar className="w-3/4" />
    </div>
  );
  return (
    <div className={`flex gap-[4cqw] ${shape === "text" ? "w-3/5" : ""}`}>
      {column}
      {shape === "columns" && column}
    </div>
  );
}
