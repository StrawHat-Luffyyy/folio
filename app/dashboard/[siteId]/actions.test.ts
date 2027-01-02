import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { checkSlug, publish } from "@/app/editor/[siteId]/actions";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite, getDetails, getPublished } from "@/lib/site/store";
import { remove, saveAddress, saveInfo, unpublish } from "./actions";

/* Anyone can call these directly, so each has to find out for itself who is asking. */

const now = vi.hoisted(() => ({
  user: null as string | null,
  tags: [] as string[],
  events: [] as unknown[],
  later: [] as (() => unknown)[],
  deleteFiles: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: now.user }) }));
vi.mock("next/cache", () => ({
  updateTag: (tag: string) => void now.tags.push(tag),
  refresh: () => {},
  cacheTag: () => {},
  cacheLife: () => {},
}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => void now.later.push(task) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/analytics/server", () => ({
  trackServer: (...event: unknown[]) => void now.events.push(event),
  reportServerError: () => {},
}));
vi.mock("@/lib/site/image-store", () => ({ deleteOldImages: now.deleteFiles }));

const maya = `user_${randomUUID()}`;
let siteId: string;
let slug: string;
beforeEach(async () => {
  Object.assign(now, { user: maya, tags: [], events: [], later: [] });
  now.deleteFiles.mockClear();
  slug = `s${randomUUID().slice(0, 8)}`;
  siteId = await createSite(maya, samplePortfolio);
});

test("each new publish sends one event, and only the first is a first one", async () => {
  await publish(siteId, 0, slug);
  await publish(siteId, 0);
  await saveInfo(siteId, 0, "New", "");
  await publish(siteId, 1);
  const sent = (first_publish: boolean) => [maya, "site_published", { site_id: siteId, first_publish }];
  const edited = [maya, "site_edited", { site_id: siteId, method: "hand", kind: "page_info" }];
  expect(now.events).toEqual([sent(true), edited, sent(false)]);
  expect(now.tags).toEqual(expect.arrayContaining([`site:${siteId}`, `address:${slug}`]));
});

test("a new address refreshes the old one too", async () => {
  await publish(siteId, 0, slug);
  now.tags = [];
  const next = `${slug}x`;
  expect(await checkSlug(siteId, next)).toBeNull();
  expect(await saveAddress(siteId, next)).toBeNull();
  // The page kept at the old address has the site's tag.
  expect(now.tags).toEqual([`site:${siteId}`, `address:${next}`]);
});

test("unpublishing and deleting refresh the page, and deleting takes the images", async () => {
  await publish(siteId, 0, slug);
  now.tags = [];
  expect(await unpublish(siteId)).toBeNull();
  await expect(remove(siteId)).rejects.toThrow("redirect /dashboard");
  expect(now.tags).toEqual([`site:${siteId}`, `site:${siteId}`]);
  await Promise.all(now.later.map((task) => task()));
  expect(now.deleteFiles).toHaveBeenCalledWith(maya);
});

test.each([["signed out", null], ["someone else", "user_sam"]])("%s can't do any of it", async (_who, user) => {
  await publish(siteId, 0, slug);
  Object.assign(now, { user, tags: [], events: [] });
  expect(await publish(siteId, 0)).toMatchObject({ status: "refused" });
  expect(await saveAddress(siteId, `${slug}x`)).toEqual(expect.any(String));
  // The same answer for the address it has and for a free one.
  const answers = [await checkSlug(siteId, slug), await checkSlug(siteId, `${slug}x`)];
  expect(answers).toEqual([expect.any(String), answers[0]]);
  expect(await saveInfo(siteId, 0, "Mine", "")).toHaveProperty("problem");
  expect(await unpublish(siteId)).toEqual(expect.any(String));
  expect(await remove(siteId)).toEqual(expect.any(String));
  expect(now.tags).toEqual([]);
  expect(now.events).toEqual([]);
  expect(await getPublished(slug)).toMatchObject({ id: siteId });
  expect(await getDetails(maya, siteId)).toMatchObject({ slug, revision: 0 });
});
