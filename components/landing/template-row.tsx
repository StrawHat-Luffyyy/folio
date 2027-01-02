import { TemplateCards } from "@/components/template-cards";
import { SectionHeading } from "./section-heading";

/** Right under the hero: designs to start from, next to starting from nothing. */
export function TemplateRow() {
  return (
    <section id="templates" className="seam scroll-mt-4 py-24 desk:py-32">
      <div className="wrap">
        <SectionHeading
          title="Or start from a design."
          lead="Choose one and describe yourself, and the AI puts your words in it. Or take it as it is and change it by hand."
        />
        <TemplateCards className="mt-12 desk:mt-16" />
      </div>
    </section>
  );
}
