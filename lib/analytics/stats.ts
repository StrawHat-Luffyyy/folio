import "server-only";
import project from "@/posthog.json";
import { baseProperties } from "./events";
import { sourceName } from "./sources";

/** How far back views go. */
export const STATS_DAYS = 7;

/**
 * The saved query in PostHog, called an endpoint. It answers from its cache for 15 minutes. The query is
 * in site-views.sql beside this file. Changing it there makes a new version, and this picks which one we use.
 */
const ENDPOINT = `${project.host}/api/projects/${project.projectId}/endpoints/site_views_by_source/run?version=1`;
const TIMEOUT = 5000;

export type Views = Partial<Record<string, { total: number; sources: { name: string; views: number }[] }>>;

/**
 * The views of some sites, each with its sources from most to least. A site without views isn't in it.
 * Only pass sites that the user owns. Null if PostHog doesn't answer, and it never throws.
 */
export async function getViews(siteIds: string[]): Promise<Views | null> {
  if (siteIds.length === 0) return {};
  const key = process.env.POSTHOG_VIEWS_API_KEY;
  if (!key) return null;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        variables: {
          // In the same order each time, so that PostHog finds its cached answer.
          site_ids: [...siteIds].sort().join(","),
          views_environment: baseProperties.environment,
          views_days: STATS_DAYS,
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) throw new Error(`PostHog answered ${response.status}`);
    return addUp(await response.json());
  } catch (error) {
    console.warn("Could not load site views from PostHog", error);
    return null;
  }
}

function addUp(answer: unknown): Views {
  const rows = (answer as { results?: unknown } | null)?.results;
  if (!Array.isArray(rows)) throw new Error("PostHog answered something else");
  const counts = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (!Array.isArray(row)) throw new Error("PostHog answered something else");
    const [siteId, tag, host, views] = row;
    const sources = counts.get(String(siteId)) ?? new Map<string, number>();
    counts.set(String(siteId), sources);
    const name = sourceName(tag || null, host || null);
    sources.set(name, (sources.get(name) ?? 0) + Number(views));
  }
  return Object.fromEntries(
    [...counts].map(([siteId, named]) => {
      const sources = [...named].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views);
      return [siteId, { total: sources.reduce((sum, { views }) => sum + views, 0), sources }];
    }),
  );
}
