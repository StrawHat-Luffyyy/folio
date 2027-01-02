import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite, publishSite, savePageInfo, unpublishSite } from "@/lib/site/store";
import { GET } from "./[slug]/route";
import { GET as getCard } from "./[slug]/card.png/route";

/* What visitors get. Keeping pages is up to Next.js, so here each one is made again. */

vi.mock("server-only", () => ({}));
const tags = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ cacheTag: (tag: string) => void tags.push(tag), cacheLife: () => {} }));

const maya = `user_${randomUUID()}`;
let siteId: string;
let slug: string;
beforeEach(async () => {
  tags.length = 0;
  slug = `s${randomUUID().slice(0, 8)}`;
  siteId = await createSite(maya, samplePortfolio);
});

const open = (slug: string) => GET(new Request("http://localhost"), { params: Promise.resolve({ slug }) });
const card = (slug: string) => getCard(new Request("http://localhost"), { params: Promise.resolve({ slug }) });

test("only what was published, and only while it is", async () => {
  expect((await open(slug)).status).toBe(404);
  expect((await card(slug)).status).toBe(404);

  await publishSite(maya, siteId, 0, slug);
  await savePageInfo(maya, siteId, 0, { title: "Secret draft", description: "" });
  const response = await open(slug);
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(response.headers.get("Set-Cookie")).toBeNull();
  const page = await response.text();
  expect(page).toContain(samplePortfolio.info.title);
  expect(page).not.toContain("Secret draft");
  expect(page).toContain(`content="https://folio.test/s/${slug}/card.png?v=0"`);
  expect(page.match(/<script/g)).toHaveLength(1);
  expect(page).not.toMatch(/clerk|posthog/i);
  expect(tags).toEqual(expect.arrayContaining([`address:${slug}`, `site:${siteId}`]));

  await unpublishSite(maya, siteId);
  const gone = await open(slug);
  expect(gone.status).toBe(404);
  const missing = await gone.text();
  expect(missing).toContain("There’s no site here");
  expect(missing).not.toContain("<script");
});

test("a name that can't be an address isn't even looked up", async () => {
  for (const bad of ["view", "-", "A", "../x", "a".repeat(500)]) expect((await open(bad)).status).toBe(404);
  expect(tags).toEqual([]);
});

test("the share image is a PNG", async () => {
  await publishSite(maya, siteId, 0, slug);
  const response = await card(slug);
  expect(response.headers.get("Content-Type")).toBe("image/png");
  expect([...new Uint8Array(await response.arrayBuffer()).slice(1, 4)]).toEqual([80, 78, 71]);
});
