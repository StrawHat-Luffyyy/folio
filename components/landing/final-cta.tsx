import type { CSSProperties } from "react";
import { Arrow, ButtonLink } from "@/components/button";
import { Logo } from "@/components/logo";
import { Leaves } from "./leaves";

const after = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

/**
 * The last scene. With the footer it fills one screen, and the surface runs on behind
 * both, so the page ends as a single picture.
 */
export function FinalCta() {
  return (
    <section className="relative isolate">
      <Leaves className="absolute inset-x-0 top-[38%] -bottom-10 -z-1 mask-b-from-75% desk:top-[19%] desk:-bottom-16 desk:mask-b-from-78%" />
      <div
        data-arrive=""
        className="wrap min-h-[44rem] pt-20 desk:min-h-[max(44rem,calc(100svh-5.75rem))] desk:pt-28"
      >
        <h2 className="text-display">
          <span className="line-mask">
            <span>Someone’s about to</span>
          </span>{" "}
          <span className="line-mask text-soft" style={after(110)}>
            <span>look you up.</span>
          </span>
        </h2>
        <p className="arrive mt-7 text-[1.0625rem] text-pretty text-soft" style={after(300)}>
          Give them something worth finding. It takes about five minutes.
        </p>
        <div className="arrive mt-8 flex flex-wrap gap-2.5" style={after(400)}>
          <ButtonLink href="/sign-up" className="group">
            Build my site <Arrow />
          </ButtonLink>
          <ButtonLink href="#features" variant="secondary">
            See how it works
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative">
      <div className="wrap flex flex-wrap items-center gap-x-5 gap-y-2 py-6 text-[0.8125rem] text-muted">
        <Logo />
        <p>© 2027 Folio</p>
        <nav aria-label="Footer" className="flex gap-1 max-sm:-ml-2.5 max-sm:w-full sm:ml-auto">
          {[
            ["Features", "#features"],
            ["Templates", "#templates"],
            ["Pricing", "#pricing"],
            ["FAQ", "#faq"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center rounded-control px-2.5 transition-colors hover:text-fg"
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
