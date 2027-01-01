import Link from "next/link";
import type { SiteSummary } from "@/lib/site/store";
import { timeAgo } from "@/lib/time-ago";

export function SiteCard({ site: { id, title, revision, updatedAt }, now }: { site: SiteSummary; now: Date }) {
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
        Draft · Edited <time dateTime={updatedAt.toISOString()}>{timeAgo(updatedAt, now)}</time>
      </p>
    </li>
  );
}
