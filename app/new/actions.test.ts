import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { finishRequest, getSite, listSites, reserveRequest } from "@/lib/site/store";
import { templates } from "@/lib/site/templates";
import { startSite } from "./actions";

let signedIn: string | null;
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: signedIn, has: () => false }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

beforeEach(() => void (signedIn = `user_${randomUUID()}`));

test("makes a site for the prompt, and only one when it is sent again", async () => {
  const id = randomUUID();
  expect(await startSite(" A portfolio ", id)).toEqual({ siteId: id });
  expect(await startSite("A portfolio", id)).toEqual({ siteId: id });
  expect((await getSite(signedIn!, id))?.build?.prompt).toBe("A portfolio");
  expect(await listSites(signedIn!)).toHaveLength(1);
});

test.each([["a word", "sample"], ["a list", [randomUUID()]], ["nothing", undefined]])(
  "says so when the id is %s, and makes no site",
  async (_what, id) => {
    expect(await startSite("A portfolio", id as string)).toEqual({ problem: expect.any(String) });
    expect(await listSites(signedIn!)).toHaveLength(0);
  },
);

test("makes nothing for someone who is signed out", async () => {
  signedIn = null;
  expect(await startSite("A portfolio", randomUUID())).toEqual({ problem: expect.any(String) });
});

test("copies a template as it is when there are no words, and only once", async () => {
  const id = randomUUID();
  expect(await startSite("  ", id, "links")).toEqual({ siteId: id });
  expect(await startSite("", id, "links")).toEqual({ siteId: id });
  const saved = await getSite(signedIn!, id);
  expect(saved?.build).toBeNull();
  expect(saved?.site).toEqual(templates.links.site);
  expect(await listSites(signedIn!)).toHaveLength(1);
});

test("builds in a template's design when there are words too", async () => {
  const id = randomUUID();
  await startSite("Coffee from Leeds", id, "landing");
  const saved = await getSite(signedIn!, id);
  expect(saved?.build).toMatchObject({ prompt: "Coffee from Leeds", template: "landing" });
  expect(saved?.site.sections).toHaveLength(0);
});

test.each(["sample", "__proto__", "", 3])("makes nothing from %j, which isn't a template", async (template) => {
  expect(await startSite("A portfolio", randomUUID(), template as string)).toEqual({ problem: expect.any(String) });
  expect(await listSites(signedIn!)).toHaveLength(0);
});

test("without AI edits left it makes no empty site, but still copies a template", async () => {
  const first = randomUUID();
  await startSite("A portfolio", first);
  for (let count = 0; count < 10; count++) {
    const id = randomUUID();
    await reserveRequest({ id, userId: signedIn!, siteId: first, kind: "edit" }, 10);
    await finishRequest(signedIn!, id, "completed");
  }
  expect(await startSite("Another", randomUUID())).toEqual({ limit: "free" });
  expect(await startSite("Another", randomUUID(), "links")).toEqual({ limit: "free" });
  expect(await listSites(signedIn!)).toHaveLength(1);
  // The same one sent again was made before the limit.
  expect(await startSite("A portfolio", first)).toEqual({ siteId: first });
  const copy = randomUUID();
  expect(await startSite("", copy, "links")).toEqual({ siteId: copy });
});
