import { EditDemo } from "./edit-demo";
import { SectionHeading } from "./section-heading";
import { Story } from "./story";

export function Features() {
  return (
    <section id="features" className="scroll-mt-10 border-t border-line pt-24 desk:pt-36">
      <div className="wrap">
        <SectionHeading
          title="From a few sentences to"
          accent="a site you’re proud of."
          lead="Every phrase you write becomes part of the page. The AI writes the first draft, section by section."
        />
      </div>
      <Story />
      <div className="wrap pt-10 pb-24 desk:pb-36">
        <div className="mb-10 desk:mb-24 desk:ml-[33.333%]">
          <SectionHeading
            title="Then make it yours."
            lead="Ask for a change in your own words, or select anything and style it yourself. This page is real, so try it."
          />
        </div>
        <EditDemo />
      </div>
    </section>
  );
}
