import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { getViews } from "@/lib/analytics/stats";
import { planOf, STATS_DAYS } from "@/lib/billing/plan";
import { siteUrl } from "@/lib/site/address";
import { getDetails } from "@/lib/site/store";
import { DashboardFrame } from "../frame";
import { Settings } from "./settings";
import { SiteViews } from "./site-views";

export const metadata: Metadata = { title: "Site settings" };

export default async function SiteSettingsPage({ params }: PageProps<"/dashboard/[siteId]">) {
  const { userId, has } = await auth.protect();
  const { siteId } = await params;
  // Prisma makes a random id for each query, which Next refuses while it prefetches the page.
  await io();
  const site = await getDetails(userId, siteId);
  if (!site) notFound();
  const { slug, publishedRevision, revision, info } = site;
  const plan = planOf(has);
  const isLive = slug !== null && publishedRevision !== null;

  return (
    <DashboardFrame title={info.title} hasBack>
      <p className="mt-2 text-soft">
        {isLive ? (
          <>
            {publishedRevision === revision ? "Live at " : "Live, with unpublished changes, at "}
            <a
              href={siteUrl(slug)}
              target="_blank"
              className="ph-no-capture break-words text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg"
            >
              {siteUrl(slug).replace(/^https?:\/\//, "")}
            </a>
          </>
        ) : slug ? (
          "Not live. Its address is kept for you."
        ) : (
          "A draft that only you can see."
        )}
      </p>
      <Settings siteId={siteId} site={site} plan={plan}>
        {/* A site that was never live can't have any. */}
        <SiteViews siteId={siteId} isLive={isLive} plan={plan} views={getViews(slug ? [siteId] : [], STATS_DAYS[plan])} />
      </Settings>
    </DashboardFrame>
  );
}
