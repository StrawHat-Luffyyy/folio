import Image from "next/image";
import { Arrow, ButtonLink } from "@/components/button";
import { Logo } from "@/components/logo";
import leaves from "@/public/samples/leaves.webp";

export function FinalCta() {
  return (
    <section className="relative isolate overflow-clip border-t border-line bg-bg">
      <Image
        src={leaves}
        alt=""
        sizes="(width >= 56.25rem) 100vw, 180vw"
        className="drift-slow absolute inset-x-0 bottom-0 -z-1 h-[62%] w-full mask-t-from-60% object-cover object-[68%_80%] mix-blend-screen desk:h-[68%]"
      />
      <div className="wrap flex min-h-[46rem] flex-col pt-24 pb-40 desk:min-h-[56rem] desk:pt-36">
        <div className="reveal">
          <h2 className="text-display text-balance">
            Someone’s about to <span className="block text-soft">look you up.</span>
          </h2>
          <p className="mt-7 text-[1.0625rem] text-pretty text-soft">
            Give them something worth finding. It takes about five minutes.
          </p>
          <div className="mt-8 flex flex-wrap gap-2.5">
            <ButtonLink href="/sign-up" className="group">
              Build my site <Arrow />
            </ButtonLink>
            <ButtonLink href="#features" variant="secondary">
              See how it works
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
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
