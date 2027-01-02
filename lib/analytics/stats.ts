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
/** The LIMIT in the query. */
const MAX_ROWS = 10_000;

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

type Row = [siteId: string, tag: string, host: string, views: number];

function isRow(row: unknown): row is Row {
  if (!Array.isArray(row) || row.length !== 4) return false;
  const views: unknown = row[3];
  return row.slice(0, 3).every((name) => typeof name === "string") && Number.isSafeInteger(views) && (views as number) >= 0;
}

function addUp(answer: unknown): Views {
  const { results: rows, hasMore } = (answer ?? {}) as { results?: unknown; hasMore?: unknown };
  if (!Array.isArray(rows) || !rows.every(isRow)) throw new Error("PostHog answered something else");
  // The smallest are left out, which could be all of one site's. No number is better than a wrong one.
  if (hasMore === true || rows.length >= MAX_ROWS) throw new Error("There are too many sources to add up");
  const counts = new Map<string, Map<string, number>>();
  for (const [siteId, tag, host, views] of rows) {
    const sources = counts.get(siteId) ?? new Map<string, number>();
    counts.set(siteId, sources);
    const name = sourceName(tag || null, host || null);
    sources.set(name, (sources.get(name) ?? 0) + views);
  }
  return Object.fromEntries(
    [...counts].map(([siteId, named]) => {
      const sources = [...named].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views);
      return [siteId, { total: sources.reduce((sum, { views }) => sum + views, 0), sources }];
    }),
  );
}
