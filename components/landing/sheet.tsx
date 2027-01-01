import type { CSSProperties } from "react";
import type { Site } from "./samples";

export type Phase = "apart" | "wire" | "page" | "gone";

/** A sample site as layers. sheet.css moves them between phases. Always decorative. */
export function Sheet({
  site,
  phase,
  inked,
  draft,
  floor = false,
  className = "",
}: {
  site: Site;
  phase?: Phase;
  /** Which pieces have their content. The others are outlines. All of them if left out. */
  inked?: (name: string) => boolean;
  /** Dark paper, before the page gets its own style. */
  draft?: boolean;
  floor?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-phase={phase}
      data-tone={site.tone}
      data-draft={draft}
      className={`sheet select-none ${className}`}
    >
      {floor && <div className="sheet-floor" />}
      <div className="sheet-base" />
      {site.pieces.map(({ name, box: [left, top, width, height], from: [x, y, z], body }, i) => (
        <div
          key={name}
          data-ink={inked ? inked(name) : undefined}
          className="piece"
          style={
            {
              left: `${left / 2}%`,
              top: `${top / 1.5}%`,
              width: `${width / 2}%`,
              height: `${height / 1.5}%`,
              "--i": i,
              "--x": x,
              "--y": y,
              "--z": z,
            } as CSSProperties
          }
        >
          <div className="piece-wire text-soft">
            <span className="absolute top-1.5 left-2.5 type-3.25 leading-none">{name}</span>
          </div>
          <div className="piece-body">{body}</div>
        </div>
      ))}
    </div>
  );
}

export function PhoneSheet({ site, className = "" }: { site: Site; className?: string }) {
  return (
    <div aria-hidden="true" className={`sheet-box select-none ${className}`}>
      <div className="sheet-phone aspect-50/104 overflow-hidden border border-muted bg-bg round-5">
        {site.phone}
      </div>
    </div>
  );
}
