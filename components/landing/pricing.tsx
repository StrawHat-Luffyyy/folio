import type { CSSProperties } from "react";
import { Arrow, ButtonLink } from "@/components/button";
import { Icon } from "@/components/icons";
import { AI_EDITS, PRO_INCLUDES, STATS_DAYS } from "@/lib/billing/plan";
import { SectionHeading } from "./section-heading";

const plans: {
  name: string;
  what: string;
  price: string;
  per: string;
  includes: string[];
  action: string;
  href: string;
  popular: boolean;
}[] = [
  {
    name: "Free",
    what: "Everything you need to get a great site live.",
    price: "$0",
    per: "forever",
    includes: [
      "Unlimited one-page sites",
      `${AI_EDITS.free} AI edits a month`,
      "Unlimited edits by hand",
      `Visitor stats for the last ${STATS_DAYS.free} days`,
    ],
    action: "Start for free",
    href: "/sign-up",
    popular: false,
  },
  {
    name: "Pro",
    what: "For when you’re actively job hunting.",
    price: "$9",
    per: "a month",
    includes: PRO_INCLUDES,
    action: "Go Pro",
    href: "/pricing",
    popular: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="seam py-24 desk:py-36">
      <div className="wrap">
        <SectionHeading
          title="Free to start."
          accent="Pro when it counts."
          lead="Build and publish for free. Upgrade when you want more AI help and the full picture of who visits."
        />
        <div data-arrive="" className="mt-14 grid gap-4 desk:mt-20 desk:grid-cols-[1fr_1.25fr] desk:gap-0">
          {plans.map((plan, i) => (
            <article
              key={plan.name}
              style={{ "--delay": `${i * 110}ms` } as CSSProperties}
              className={`arrive flex flex-col rounded-card p-6 desk:p-10 ${
                plan.popular
                  ? "lit border border-line-strong bg-[radial-gradient(110%_85%_at_100%_0%,var(--color-line),var(--color-surface)_62%)] desk:-my-6 desk:py-16"
                  : "border border-transparent max-desk:border-line desk:pl-0"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-heading">{plan.name}</h3>
                {plan.popular && (
                  <span className="rounded-full bg-solid px-3 py-1 text-xs font-medium text-on-solid">
                    Most popular
                  </span>
                )}
              </div>
              <p className="mt-7 -ml-[0.055em] text-[clamp(5.5rem,12vw,10rem)] leading-[0.85] font-medium tracking-[-0.07em]">
                {plan.price}{" "}
                <span className="text-base font-normal tracking-normal text-soft">{plan.per}</span>
              </p>
              <p className="mt-8 text-[1.0625rem] text-soft">{plan.what}</p>
              <ul className="mt-5 mb-9 grid gap-3">
                {plan.includes.map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <Icon name="check" className="size-4 text-soft" />
                    {item}
                  </li>
                ))}
              </ul>
              <ButtonLink
                href={plan.href}
                variant={plan.popular ? "primary" : "secondary"}
                className="group mt-auto sm:self-start"
              >
                {plan.action}
                <Arrow />
              </ButtonLink>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
