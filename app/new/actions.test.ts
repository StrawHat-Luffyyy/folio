import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import { getSite, listSites } from "@/lib/site/store";
import { startBuild } from "./actions";

let signedIn: string | null;
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: signedIn }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

beforeEach(() => void (signedIn = `user_${randomUUID()}`));

test("makes a site for the prompt, and only one when it is sent again", async () => {
  const id = randomUUID();
  expect(await startBuild(" A portfolio ", id)).toEqual({ siteId: id });
  expect(await startBuild("A portfolio", id)).toEqual({ siteId: id });
  expect((await getSite(signedIn!, id))?.build?.prompt).toBe("A portfolio");
  expect(await listSites(signedIn!)).toHaveLength(1);
});

test.each([["a word", "sample"], ["a list", [randomUUID()]], ["nothing", undefined]])(
  "says so when the id is %s, and makes no site",
  async (_what, id) => {
    expect(await startBuild("A portfolio", id as string)).toEqual({ problem: expect.any(String) });
    expect(await listSites(signedIn!)).toHaveLength(0);
  },
);

test("makes nothing for someone who is signed out", async () => {
  signedIn = null;
  expect(await startBuild("A portfolio", randomUUID())).toEqual({ problem: expect.any(String) });
});
