import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { listSites } from "@/lib/site/store";
import { CopySample } from "./copy-sample";
import { DashboardFrame, grid } from "./frame";
import { KeepFresh } from "./keep-fresh";
import { PromptForm } from "./prompt-form";
import { SiteCard } from "./site-card";

export const metadata: Metadata = { title: "Your sites" };

export default async function DashboardPage() {
  const { userId } = await auth.protect();
  // Prisma makes a random id for each query, which Next refuses while it prefetches the page.
  await io();
  const sites = await listSites(userId);
  const now = new Date();

  if (sites.length === 0) {
    return (
      <DashboardFrame>
        <PromptForm />
        <section className="mt-10 flex flex-col items-start gap-4 border-t border-line pt-10">
          <h2 className="text-heading">Or start from a sample</h2>
          <p className="max-w-md text-soft">
            Get your own copy of our sample portfolio. Change the words, the look and the sections,
            and it saves as you go.
          </p>
          <CopySample />
        </section>
      </DashboardFrame>
    );
  }
  return (
    <DashboardFrame action={<CopySample />}>
      <PromptForm />
      <KeepFresh sites={sites.map(({ id, revision }) => ({ id, revision }))} />
      <ul className={grid}>
        {sites.map((site) => (
          <SiteCard key={site.id} site={site} now={now} />
        ))}
      </ul>
    </DashboardFrame>
  );
}
