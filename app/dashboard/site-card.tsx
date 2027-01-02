import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import type { Views } from "@/lib/analytics/stats";
import { STATS_DAYS, type Plan } from "@/lib/billing/plan";
import { sitePath } from "@/lib/site/slug";
import type { SiteSummary } from "@/lib/site/store";
import { timeAgo } from "@/lib/time-ago";

// Above the link that covers the card.
const onTop = "relative z-10 inline-flex min-h-11 items-center transition-colors hover:text-fg desk:min-h-8";

export function SiteCard({
  site: { id, title, revision, updatedAt, slug, publishedRevision },
  now,
  plan,
  views,
}: {
  site: SiteSummary;
  now: Date;
  plan: Plan;
  views: Promise<Views | null>;
}) {
  const isLive = slug !== null && publishedRevision !== null;
  const status = !isLive ? "Draft" : publishedRevision === revision ? "Live" : "Unpublished changes";
  return (
    // The title and the page are the user's own words, so PostHog doesn't get them.
    <li className="ph-no-capture group relative min-w-0">
      <div
        inert
        className="lit relative aspect-[16/10] overflow-hidden rounded-card border border-line bg-surface transition duration-500 ease-settle group-hover:-translate-y-1 group-hover:border-line-strong"
      >
        {/* Four times the card's size, so the page lays itself out for a desktop. */}
        <iframe
          // A new frame for each revision. Changing the address of this one would add a step to Back.
          key={revision}
          src={`/editor/${id}/preview?revision=${revision}`}
          title=""
          loading="lazy"
          scrolling="no"
          sandbox="allow-same-origin"
          className="absolute top-0 left-0 size-[400%] origin-top-left scale-25"
        />
      </div>
      <h2 className="mt-4 truncate font-medium">
        {/* Covers the whole card. */}
        <Link href={`/editor/${id}`} className="after:absolute after:inset-0 after:rounded-card">
          {title}
        </Link>
      </h2>
      <p className="mt-0.5 text-sm text-muted">
        {status} · Edited <time dateTime={updatedAt.toISOString()}>{timeAgo(updatedAt, now)}</time>
      </p>
      {isLive && (
        <p className="mt-0.5 min-h-5 text-sm text-muted">
          <Suspense fallback="Loading views…">
            <CardViews siteId={id} plan={plan} views={views} />
          </Suspense>
        </p>
      )}
      <p className="mt-1 flex flex-wrap gap-x-5 text-sm text-soft">
        {isLive && (
          <a href={sitePath(slug)} target="_blank" className={`${onTop} gap-1.5`}>
            Open site
            <Icon name="arrow" className="size-3.5 -rotate-45" />
          </a>
        )}
        <Link href={`/dashboard/${id}`} className={onTop}>
          Settings
        </Link>
      </p>
    </li>
  );
}

async function CardViews({ siteId, plan, views }: { siteId: string; plan: Plan; views: Promise<Views | null> }) {
  const all = await views;
  if (!all) return "Views are unavailable right now";
  const site = all[siteId];
  if (!site) return plan === "pro" ? "No views yet" : `No views in the last ${STATS_DAYS[plan]} days`;
  const { total, sources } = site;
  const top = sources[0].name === "Direct" ? "Most came directly" : `Most from ${sources[0].name}`;
  const when = plan === "pro" ? "" : ` in ${STATS_DAYS[plan]} days`;
  return `${total.toLocaleString("en")} ${total === 1 ? "view" : "views"}${when} · ${top}`;
}
