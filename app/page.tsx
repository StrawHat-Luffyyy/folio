import "@/components/landing/sheet.css";
import { Arrivals } from "@/components/landing/arrivals";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { FinalCta, SiteFooter } from "@/components/landing/final-cta";
import { Hero, SiteHeader } from "@/components/landing/hero";
import { Pricing } from "@/components/landing/pricing";
import { TemplateRow } from "@/components/landing/template-row";
import { Templates } from "@/components/landing/templates";
import { TemplateChoice } from "@/components/template-choice";

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <a
        href="#main"
        className="sr-only z-40 rounded-control bg-solid text-sm font-medium text-on-solid focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <TemplateChoice>
          <Hero />
          <TemplateRow />
        </TemplateChoice>
        <Features />
        <Templates />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
      <Arrivals />
    </div>
  );
}
