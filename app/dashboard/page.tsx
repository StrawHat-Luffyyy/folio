import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { after } from "next/server";
import { ButtonLink } from "@/components/button";
import { TemplateCards } from "@/components/template-cards";
import { TemplateChoice } from "@/components/template-choice";
import { reportServerError } from "@/lib/analytics/server";
import { getViews } from "@/lib/analytics/stats";
import { planOf, STATS_DAYS } from "@/lib/billing/plan";
import { deleteOldImages } from "@/lib/site/image-store";
import { listSites } from "@/lib/site/store";
import { DashboardFrame, grid } from "./frame";
import { KeepFresh } from "./keep-fresh";
import { PromptForm } from "./prompt-form";
import { SiteCard } from "./site-card";

export const metadata: Metadata = { title: "Your sites" };

export default async function DashboardPage() {
  const { userId, has } = await auth.protect();
  // Prisma makes a random id for each query, which Next refuses while it prefetches the page.
  await io();
  const sites = await listSites(userId);
  const now = new Date();
  // Images that couldn't be deleted together with their site get another try here.
  after(() => deleteOldImages(userId).catch((error) => reportServerError(error, userId)));
  // Not waited for, so that the sites show right away.
  const plan = planOf(has);
  const views = getViews(sites.filter(({ slug }) => slug !== null).map(({ id }) => id), STATS_DAYS[plan]);

  if (sites.length === 0) {
    return (
      <DashboardFrame>
        <TemplateChoice>
          <PromptForm />
          <Designs />
        </TemplateChoice>
      </DashboardFrame>
    );
  }
  return (
    <DashboardFrame
      action={
        <ButtonLink href="#designs" variant="secondary">
          Start from a design
        </ButtonLink>
      }
    >
      <TemplateChoice>
        <PromptForm />
        <KeepFresh sites={sites.map(({ id, revision }) => ({ id, revision }))} />
        <ul className={grid}>
          {sites.map((site) => (
            <SiteCard key={site.id} site={site} now={now} plan={plan} views={views} />
          ))}
        </ul>
        <Designs />
      </TemplateChoice>
    </DashboardFrame>
  );
}

function Designs() {
  return (
    <section id="designs" aria-labelledby="designs-title" className="mt-16 scroll-mt-8 border-t border-line pt-10 desk:mt-20">
      <h2 id="designs-title" className="text-heading">
        Or start from a design
      </h2>
      <p className="mt-2 max-w-lg text-pretty text-soft">
        Choose one and describe the site above, and the AI puts your words in it. Or take it as it is
        and change it by hand.
      </p>
      <TemplateCards className="mt-8" />
    </section>
  );
}
