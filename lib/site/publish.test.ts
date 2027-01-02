import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "vitest";
import { database } from "@/lib/db";
import { setSectionHidden } from "./change";
import { imagePath } from "./image";
import { samplePortfolio } from "./sample";
import { slugProblems } from "./slug";
import {
  changeSlug,
  createBuild,
  createSite,
  deleteLeftovers,
  deleteSite,
  getDetails,
  getDraft,
  getPublished,
  getSite,
  isSlugFree,
  listSites,
  MAX_IMAGES_A_SITE,
  publishSite,
  reserveImage,
  reserveRequest,
  savePageInfo,
  saveSite,
  unpublishSite,
} from "./store";
import type { Site } from "./types";

/* These run against a real Postgres, made by test/database.ts with the real migrations. */

const name = () => `s${randomUUID().slice(0, 8)}`;
let maya: string;
let sam: string;
let siteId: string;
let slug: string;
beforeEach(async () => {
  maya = `user_${randomUUID()}`;
  sam = `user_${randomUUID()}`;
  slug = name();
  siteId = await createSite(maya, samplePortfolio);
});

const info = (title: string) => ({ title, description: "New" });
const edit = (title: string, revision = 0) => savePageInfo(maya, siteId, revision, info(title));
const liveTitle = async (at = slug) => (await getPublished(at))?.site.info.title ?? null;

describe("publishing", () => {
  test("shows the draft as it was, until the next publish", async () => {
    expect(await getPublished(slug)).toBeNull();
    const first = await publishSite(maya, siteId, 0, slug);
    expect(first).toEqual({ status: "published", slug, isNew: true, isFirst: true });
    expect(await getPublished(slug)).toEqual({ id: siteId, ownerId: maya, site: samplePortfolio, revision: 0 });

    expect(await edit("Changed")).toEqual({ status: "saved", revision: 1 });
    expect((await getDraft(maya, siteId))?.info.title).toBe("Changed");
    expect(await liveTitle()).toBe(samplePortfolio.info.title);
    expect(await getDetails(maya, siteId)).toMatchObject({ revision: 1, publishedRevision: 0, slug });

    const second = await publishSite(maya, siteId, 1);
    expect(second).toEqual({ status: "published", slug, isNew: true, isFirst: false });
    expect(await liveTitle()).toBe("Changed");
  });

  test("doesn't count as an edit", async () => {
    const before = await listSites(maya);
    await publishSite(maya, siteId, 0, slug);
    expect(await listSites(maya)).toEqual([{ ...before[0], slug, publishedRevision: 0 }]);
  });

  test("the same page twice counts once", async () => {
    const [a, b] = await Promise.all([publishSite(maya, siteId, 0, slug), publishSite(maya, siteId, 0, name())]);
    expect([a, b].filter((result) => result.status === "published" && result.isNew)).toHaveLength(1);
    expect([a, b].filter((result) => result.status === "published" && result.isFirst)).toHaveLength(1);
    const { slug: kept } = (await getDetails(maya, siteId))!;
    expect(a).toMatchObject({ slug: kept });
    expect(b).toMatchObject({ slug: kept });
  });

  test("a later page twice at once counts once too", async () => {
    await publishSite(maya, siteId, 0, slug);
    await edit("Changed");
    const results = await Promise.all([1, 2, 3].map(() => publishSite(maya, siteId, 1)));
    expect(results.map((result) => result.status)).toEqual(["published", "published", "published"]);
    expect(results.filter((result) => result.status === "published" && result.isNew)).toHaveLength(1);
  });

  test("refuses a page the user hasn't seen", async () => {
    await edit("Newer");
    expect(await publishSite(maya, siteId, 0, slug)).toMatchObject({ status: "refused" });
    expect(await publishSite(maya, siteId, 9, slug)).toMatchObject({ status: "refused" });
    expect(await getPublished(slug)).toBeNull();
  });

  test("refuses an empty page", async () => {
    const empty = samplePortfolio.sections.reduce<Site>(
      (site, section) => setSectionHidden(site, section.id, true).site,
      samplePortfolio,
    );
    const id = await createSite(maya, empty);
    expect(await publishSite(maya, id, 0, slug)).toMatchObject({ status: "refused" });
  });

  test("refuses, and leaves alone, a page the AI is writing", async () => {
    const id = await createBuild(maya, "A portfolio");
    await reserveRequest({ id: randomUUID(), userId: maya, siteId: id, kind: "build" }, 10);
    expect(await publishSite(maya, id, 0, slug)).toMatchObject({ status: "refused" });
    expect(await savePageInfo(maya, id, 0, info("Mine"))).toMatchObject({ status: "refused" });
    expect(await getSite(maya, id)).toMatchObject({ revision: 0 });
  });
});

describe("the address", () => {
  test.each([undefined, "", "ab", "No", "admin", "view"])("can't be %j", async (bad) => {
    expect(await publishSite(maya, siteId, 0, bad)).toMatchObject({ status: "address" });
    expect(await getDetails(maya, siteId)).toMatchObject({ slug: null, publishedRevision: null });
  });

  test("goes to one of two people who ask at once", async () => {
    const other = await createSite(sam, samplePortfolio);
    const results = await Promise.all([publishSite(maya, siteId, 0, slug), publishSite(sam, other, 0, slug)]);
    expect(results.map(({ status }) => status).sort()).toEqual(["address", "published"]);
    expect(results).toContainEqual({ status: "address", reason: slugProblems.taken });
  });

  test("moves the live page, and frees the old one", async () => {
    await publishSite(maya, siteId, 0, slug);
    const next = name();
    expect(await changeSlug(maya, siteId, next)).toEqual({ status: "changed" });
    expect(await getPublished(slug)).toBeNull();
    expect(await getPublished(next)).toMatchObject({ id: siteId });
    expect(await isSlugFree(randomUUID(), slug)).toBe(true);
    expect(await isSlugFree(siteId, next)).toBe(true);
    expect(await isSlugFree(randomUUID(), next)).toBe(false);
  });

  test("can't be changed to a bad or taken one", async () => {
    const taken = name();
    await publishSite(maya, siteId, 0, slug);
    await publishSite(sam, await createSite(sam, samplePortfolio), 0, taken);
    expect(await changeSlug(maya, siteId, taken)).toEqual({ status: "refused", reason: slugProblems.taken });
    expect(await changeSlug(maya, siteId, "view")).toMatchObject({ status: "refused" });
    expect(await getPublished(slug)).toMatchObject({ id: siteId });
  });
});

test("unpublishing keeps the address and the draft, and the next publish isn't a first one", async () => {
  await publishSite(maya, siteId, 0, slug);
  expect(await unpublishSite(maya, siteId)).toBe(true);
  expect(await getPublished(slug)).toBeNull();
  expect(await getDraft(maya, siteId)).toEqual(samplePortfolio);
  const other = await createSite(sam, samplePortfolio);
  expect(await publishSite(sam, other, 0, slug)).toMatchObject({ reason: slugProblems.taken });
  expect(await publishSite(maya, siteId, 0)).toEqual({ status: "published", slug, isNew: true, isFirst: false });
});

test("page info is one more undo step, and is checked", async () => {
  await edit("Changed");
  expect((await getSite(maya, siteId))?.past).toEqual([samplePortfolio]);
  expect(await edit(" ", 1)).toMatchObject({ status: "refused" });
  expect(await edit("x".repeat(121), 1)).toMatchObject({ status: "refused" });
  expect(await edit("Fine", 1)).toEqual({ status: "saved", revision: 2 });
});

test("page info isn't saved over a page the user hasn't seen", async () => {
  await edit("From another tab");
  expect(await edit("From here")).toMatchObject({ status: "refused" });
  expect((await getDraft(maya, siteId))?.info.title).toBe("From another tab");
});

test("someone else can't do any of it", async () => {
  await publishSite(maya, siteId, 0, slug);
  expect(await publishSite(sam, siteId, 0, name())).toMatchObject({ status: "refused" });
  expect(await changeSlug(sam, siteId, name())).toMatchObject({ status: "refused" });
  expect(await savePageInfo(sam, siteId, 0, info("Mine now"))).toMatchObject({ status: "refused" });
  expect(await unpublishSite(sam, siteId)).toBe(false);
  expect(await deleteSite(sam, siteId)).toBe(false);
  expect(await getDetails(sam, siteId)).toBeNull();
  expect(await deleteSite(maya, "x")).toBe(false);
  expect(await getPublished(slug)).toEqual({ id: siteId, ownerId: maya, site: samplePortfolio, revision: 0 });
});

test("deleting takes the live page too, and then the images", async () => {
  await publishSite(maya, siteId, 0, slug);
  const image = await reserveImage(maya, siteId, 10, async () => {});
  const deleted: string[] = [];
  const clean = (user: string) => deleteLeftovers(user, async (_site, ids) => void deleted.push(...ids));
  // Not while the site is still there.
  await clean(maya);
  expect(deleted).toEqual([]);
  expect(await deleteSite(maya, siteId)).toBe(true);
  expect(await getPublished(slug)).toBeNull();
  expect(await getSite(maya, siteId)).toBeNull();
  await clean(sam);
  expect(deleted).toEqual([]);
  await clean(maya);
  expect(deleted).toEqual([image]);
});

test("images that couldn't be deleted are tried again, and other sites keep theirs", async () => {
  const { Image } = database().orm.public;
  const kept = await createSite(maya, samplePortfolio);
  const old = { userId: maya, bytes: 1, createdAt: new Date(Date.now() - 60 * 60_000) };
  const [gone, late, used] = [randomUUID(), randomUUID(), randomUUID()];
  await Image.createAndCount([{ ...old, id: gone, siteId }, { ...old, id: used, siteId: kept }]);
  await deleteSite(maya, siteId);
  const left = async () => (await Image.select("id").where({ userId: maya }).all()).map(({ id }) => id).sort();

  await expect(deleteLeftovers(maya, () => Promise.reject(new Error("down")))).rejects.toThrow("down");
  expect(await left()).toEqual([gone, used].sort());

  // An upload that was on its way gets its entry while the files are being deleted.
  const asked: unknown[] = [];
  await deleteLeftovers(maya, async (...files) => {
    asked.push(files);
    await Image.createAndCount([{ ...old, id: late, siteId, createdAt: new Date() }]);
  });
  expect(asked).toEqual([[siteId, [gone]]]);
  expect(await left()).toEqual([late, used].sort());
});

test("an image that only the live page still has is kept", async () => {
  const { Image, Site: sites } = database().orm.public;
  const old = new Date(Date.now() - 2 * 24 * 60 * 60_000);
  const ids = Array.from({ length: MAX_IMAGES_A_SITE }, () => randomUUID());
  await Image.createAndCount(ids.map((id) => ({ id, siteId, userId: maya, bytes: 1, createdAt: old })));
  const src = `https://${process.env.NEXT_PUBLIC_BLOB_HOST}/${imagePath(siteId, ids[0])}`;
  const [first, ...rest] = samplePortfolio.sections;
  const draft = { ...samplePortfolio, sections: [{ ...first, html: `<img src="${src}" alt="">` }, ...rest] };
  await sites.where({ id: siteId }).updateAndCount({ draft });
  await publishSite(maya, siteId, 0, slug);
  // Off the draft again, and out of reach of Undo.
  const save = { siteId, saveId: randomUUID(), revision: 0, draft: samplePortfolio, undone: 0, added: [] };
  expect(await saveSite(maya, save)).toMatchObject({ status: "saved" });

  const deleted: string[] = [];
  await reserveImage(maya, siteId, 1, async (unused) => void deleted.push(...unused));
  expect(deleted.sort()).toEqual(ids.slice(1).sort());
});
