import type { CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { SectionHeading } from "./section-heading";

const questions = [
  [
    "Do I need to know how to code?",
    "No. You paste your resume, pick a template, and edit by clicking or by asking. Developers can still fine-tune every detail.",
  ],
  [
    "Can I change the design later?",
    "Yes. Ask the AI to restyle it in a new direction, or change colors and fonts yourself. Your content stays.",
  ],
  [
    "Will it look good on phones?",
    "Yes. Every template is built for mobile first, and you see the mobile version next to desktop while you edit.",
  ],
  [
    "Can I use my LinkedIn profile?",
    "Yes. Copy the text from your LinkedIn profile and paste it in. We never log in to your account or scrape it.",
  ],
  [
    "What does the AI actually change?",
    "It writes and rewrites the sections of your page. Every change is checked before it’s saved, and you can undo any of it.",
  ],
  [
    "What happens when I run out of AI edits?",
    "Your site stays live and you can keep editing by hand. AI edits reset every month, or you can upgrade to Pro.",
  ],
];

export function Faq() {
  return (
    <section id="faq" className="seam py-24 desk:py-36">
      <div className="wrap grid items-start gap-10 desk:grid-cols-12 desk:gap-0">
        <div className="desk:sticky desk:top-24 desk:col-span-5 desk:pr-4">
          <SectionHeading title="Questions people ask" accent="before they start" />
        </div>
        <div data-arrive="" className="desk:col-span-7 desk:pl-10">
          {questions.map(([question, answer], i) => (
            <details
              key={question}
              open={i === 0}
              style={{ "--delay": `${i * 55}ms` } as CSSProperties}
              className="answer arrive group border-b border-line transition-colors open:border-line-strong"
            >
              <summary className="flex min-h-18 list-none items-center justify-between gap-6 rounded-control py-5 text-xl font-medium tracking-[-0.02em] text-soft transition-colors group-open:text-fg hover:text-fg [&::-webkit-details-marker]:hidden">
                {question}
                <Icon
                  name="plus"
                  className="size-5 text-muted transition-transform duration-500 ease-settle group-open:rotate-45 group-open:text-fg"
                />
              </summary>
              <p className="max-w-[36em] pr-10 pb-7 text-[1.0625rem] text-pretty text-soft">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
