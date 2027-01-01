import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite, getSite } from "@/lib/site/store";
import { save } from "./actions";
import { GET } from "./preview/route";

/* Anyone can call these directly, so each has to find out for itself who is asking. */

let signedIn: string | null = null;
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: signedIn }) }));

const maya = `user_${randomUUID()}`;
let siteId: string;
beforeEach(async () => {
  siteId = await createSite(maya, samplePortfolio);
});

const preview = () => GET(new Request("http://localhost"), { params: Promise.resolve({ siteId }) });
const changes = () => ({
  siteId,
  saveId: randomUUID(),
  revision: 0,
  draft: samplePortfolio,
  undone: 0,
  added: [samplePortfolio],
});

test.each([["signed out", null], ["someone else", "user_sam"]])("%s: no preview and no save", async (_who, user) => {
  signedIn = user;
  const response = await preview();
  expect(response.status).toBe(404);
  expect(await response.text()).not.toContain("Maya");
  expect(await save(changes())).toMatchObject({ status: user ? "refused" : "signed-out" });
  expect(await getSite(maya, siteId)).toMatchObject({ revision: 0 });
});

test("the owner gets both", async () => {
  signedIn = maya;
  const response = await preview();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  expect(response.headers.get("Content-Security-Policy")).not.toContain("allow-scripts");
  expect(await response.text()).toContain("Maya");
  expect(await save(changes())).toEqual({ status: "saved", revision: 1 });
});
