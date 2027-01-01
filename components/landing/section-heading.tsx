import type { CSSProperties } from "react";

/** A section's headline and lead. The accent is the headline's quieter half, on its own line. */
export function SectionHeading({
  title,
  accent,
  lead,
}: {
  title: string;
  accent?: string;
  lead?: string;
}) {
  return (
    <div data-arrive="">
      <h2 className="text-title">
        <span className="line-mask">
          <span>{title}</span>
        </span>
        {accent && (
          <>
            {" "}
            <span className="line-mask text-soft" style={{ "--delay": "90ms" } as CSSProperties}>
              <span>{accent}</span>
            </span>
          </>
        )}
      </h2>
      {lead && (
        <p
          className="arrive mt-6 max-w-[34em] text-[1.0625rem] text-pretty text-soft"
          style={{ "--delay": "220ms" } as CSSProperties}
        >
          {lead}
        </p>
      )}
    </div>
  );
}
