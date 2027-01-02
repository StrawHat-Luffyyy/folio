import { Show } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { AccountButton } from "@/components/account-button";
import { ButtonLink } from "@/components/button";
import { Logo } from "@/components/logo";
import { HeroStudio } from "./hero-studio";

const navLinks = [
  ["Features", "#features"],
  ["Templates", "#templates"],
  ["Pricing", "#pricing"],
  ["FAQ", "#faq"],
];

const quietLink =
  "inline-flex min-h-11 items-center rounded-control px-2 text-sm text-soft transition-colors hover:text-fg";

export function SiteHeader() {
  return (
    <header className="wrap relative z-10 flex items-center gap-2 py-4 desk:gap-7">
      <Logo />
      <nav aria-label="Main" className="hidden gap-1 desk:flex">
        {navLinks.map(([label, href]) => (
          <a key={href} href={href} className={quietLink}>
            {label}
          </a>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Suspense fallback={<SignedOutLinks />}>
          <Show when="signed-out">
            <SignedOutLinks />
          </Show>
          <Show when="signed-in">
            <ButtonLink href="/dashboard" variant="secondary">
              Your sites
            </ButtonLink>
            <AccountButton />
          </Show>
        </Suspense>
      </div>
    </header>
  );
}

function SignedOutLinks() {
  return (
    <>
      <Link href="/sign-in" className={`${quietLink} whitespace-nowrap`}>
        Log in
      </Link>
      <ButtonLink href="/sign-up" variant="secondary">
        Create your site
      </ButtonLink>
    </>
  );
}

export function Hero() {
  return (
    <section className="hero relative">
      {/* Cold light from the upper right, where the sheet stands. Reaches behind the header. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-19 bottom-0 bg-[radial-gradient(70%_80%_at_82%_22%,var(--color-raised),transparent_70%)]"
      />
      <div className="wrap relative pt-8 pb-20 desk:min-h-[clamp(34rem,min(73vw,100svh-4.75rem),62rem)] desk:pt-12 desk:pb-16">
        <h1 className="pointer-events-none relative z-2 text-display">
          <span className="line-mask">
            <span>Describe it. Get a site</span>
          </span>{" "}
          <span className="line-mask text-soft" style={{ "--delay": "110ms" } as CSSProperties}>
            <span>people remember.</span>
          </span>
        </h1>
        <HeroStudio>
          <p
            className="settle-in max-w-[30em] text-[1.0625rem] text-pretty text-soft"
            style={{ "--delay": "260ms" } as CSSProperties}
          >
            A portfolio, a landing page or a link page, designed in minutes from a few
            sentences. Change anything by asking or by hand.
          </p>
        </HeroStudio>
      </div>
    </section>
  );
}
