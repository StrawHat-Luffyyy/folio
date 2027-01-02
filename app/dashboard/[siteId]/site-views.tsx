import { Suspense } from "react";
import { Upgrade } from "@/components/billing/paywall";
import type { Views } from "@/lib/analytics/stats";
import { STATS_DAYS, type Plan } from "@/lib/billing/plan";

type Props = { siteId: string; isLive: boolean; plan: Plan; views: Promise<Views | null> };

/** How often a site was opened, and where from. */
export function SiteViews(props: Props) {
  return (
    <section
      aria-labelledby="views-title"
      className="mt-10 grid gap-x-10 gap-y-5 border-t border-line pt-8 desk:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id="views-title" className="text-heading">
          Views
        </h2>
        <p className="mt-1.5 text-sm text-pretty text-soft">
          {props.plan === "pro" ? "Since you published." : `The last ${STATS_DAYS[props.plan]} days.`} A new view can take 15
          minutes to show up.
        </p>
        {props.plan === "free" && (
          <Upgrade reason="stats" back={`views-${props.siteId}`} className="mt-1">
            See the full history
          </Upgrade>
        )}
      </div>
      <div className="max-w-lg min-w-0">
        <Suspense fallback={<Waiting />}>
          <Numbers {...props} />
        </Suspense>
      </div>
    </section>
  );
}

function Waiting() {
  return (
    <div role="status" className="motion-safe:animate-pulse">
      <span className="sr-only">Loading views…</span>
      <div className="h-10 w-16 rounded-control bg-raised" />
      <div className="mt-6 h-3 rounded-full bg-raised" />
      <div className="mt-4 h-3 w-2/3 rounded-full bg-raised" />
    </div>
  );
}

async function Numbers({ siteId, isLive, plan, views }: Props) {
  const all = await views;
  if (!all) return <p className="text-soft">Views are unavailable right now. They’re still being counted.</p>;
  const site = all[siteId];
  if (!site) {
    return (
      <p className="text-soft">
        {!isLive
          ? "Publish your site to start counting views."
          : plan === "pro"
            ? "No views yet. Share your link to get the first ones."
            : `No views in the last ${STATS_DAYS[plan]} days. Share your link to get some.`}
      </p>
    );
  }
  return (
    <>
      <p className="text-title tabular-nums">{site.total.toLocaleString("en")}</p>
      <ul className="ph-no-capture mt-5 grid gap-4">
        {site.sources.map(({ name, views }) => (
          <li key={name} className="text-sm">
            <div className="flex justify-between gap-4">
              <span className="truncate">{name}</span>
              <span className="text-soft tabular-nums">{views.toLocaleString("en")}</span>
            </div>
            <div aria-hidden="true" className="mt-2 h-1.5 rounded-full bg-raised">
              <div className="h-full rounded-full bg-solid" style={{ width: `${(views / site.total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
