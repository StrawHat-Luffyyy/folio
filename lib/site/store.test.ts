import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "vitest";
import { database } from "@/lib/db";
import { createAutosave, type History, type Save } from "./autosave";
import { createSite as newSite, restoreSite, setPageInfo, setTheme } from "./change";
import { samplePortfolio } from "./sample";
import { createBuild, createSite, getDraft, getSite, listSites, saveSite } from "./store";
import type { Site } from "./types";

/* These run against a real Postgres, made by test/database.ts with the real migrations. */

const titled = (title: string, site = samplePortfolio) => setPageInfo(site, { title }).site;
const pages = Array.from({ length: 30 }, (_, i) => titled(`Page ${i}`));

let maya: string;
let sam: string;
let siteId: string;
beforeEach(async () => {
  maya = `user_${randomUUID()}`;
  sam = `user_${randomUUID()}`;
  siteId = await createSite(maya, pages[0]);
});

const change = (changes: Partial<Record<keyof Save, unknown>> = {}) => ({
  siteId,
  saveId: randomUUID(),
  revision: 0,
  draft: pages[1],
  undone: 0,
  added: [pages[0]],
  ...changes,
});

const draftOnly = { slug: null, publishedRevision: null };
const titles = (saved: { past: Site[] } | null) => saved?.past.map(({ info }) => info.title);

describe("saving", () => {
  test("gives a site and its undo steps back exactly as they were", async () => {
    expect(await getSite(maya, siteId)).toEqual({ site: pages[0], revision: 0, past: [], build: null, publication: draftOnly });
    const draft = setTheme(pages[2], { mode: "dark" }).site;
    const result = await saveSite(maya, change({ draft, added: [pages[0], pages[1]] }));
    expect(result).toEqual({ status: "saved", revision: 1 });

    const saved = await getSite(maya, siteId);
    expect(saved).toEqual({ site: draft, revision: 1, past: [pages[0], pages[1]], build: null, publication: draftOnly });
    // The editor compares pages as text, so the order of the properties matters too.
    expect(JSON.stringify(saved)).toBe(
      JSON.stringify({ site: draft, revision: 1, past: [pages[0], pages[1]], build: null, publication: draftOnly }),
    );
    expect(await getDraft(maya, siteId)).toEqual(draft);
  });

  test("refuses a save made on an older revision, and changes nothing", async () => {
    await saveSite(maya, change());
    const before = await getSite(maya, siteId);
    const late = change({ draft: pages[9], undone: 1, added: [pages[8]] });
    expect(await saveSite(maya, late)).toEqual({ status: "conflict" });
    expect(await saveSite(maya, { ...late, revision: 7 })).toEqual({ status: "conflict" });
    expect(await getSite(maya, siteId)).toEqual(before);
  });

  test("the same save sent twice counts once", async () => {
    const save = change();
    await saveSite(maya, save);
    expect(await saveSite(maya, save)).toEqual({ status: "saved", revision: 1 });
    expect(await getSite(maya, siteId)).toMatchObject({ revision: 1, past: [pages[0]] });

    await saveSite(maya, change({ revision: 1, draft: pages[2], added: [pages[1]] }));
    expect(await saveSite(maya, save)).toEqual({ status: "conflict" });
  });

  test("of two saves at the same time, one wins whole", async () => {
    const results = await Promise.all([
      saveSite(maya, change({ draft: pages[5] })),
      saveSite(maya, change({ draft: pages[6] })),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["conflict", "saved"]);
    const winner = results[0].status === "saved" ? pages[5] : pages[6];
    expect(await getSite(maya, siteId)).toEqual({ site: winner, revision: 1, past: [pages[0]], build: null, publication: draftOnly });
  });
});

describe("undo", () => {
  test("keeps the newest 20 steps of 25 edits", async () => {
    for (let n = 0; n < 25; n += 5) {
      const added = pages.slice(n, n + 5);
      await saveSite(maya, change({ revision: n / 5, draft: pages[n + 5], added }));
    }
    const saved = await getSite(maya, siteId);
    expect(saved?.site).toEqual(pages[25]);
    expect(saved?.past).toEqual(pages.slice(5, 25));
  });

  test("replacing all 20 steps at once works too", async () => {
    await saveSite(maya, change({ draft: pages[20], added: pages.slice(0, 20) }));
    const added = pages.slice(5, 25);
    await saveSite(maya, change({ revision: 1, draft: pages[25], undone: 20, added }));
    expect((await getSite(maya, siteId))?.past).toEqual(added);
  });

  test("edit, undo, reload and undo again gives the right page", async () => {
    /** Opens the site the way the editor does, makes the changes and saves them. */
    async function visit(edits: (history: History) => History) {
      const { site, past, revision } = (await getSite(maya, siteId))!;
      const history = { site, past };
      await new Promise<void>((resolve) => {
        const autosave = createAutosave({
          siteId,
          revision,
          history,
          send: (save) => saveSite(maya, save),
          onChange: () => autosave.state.status === "saved" && resolve(),
        });
        autosave.change(edits(history));
        autosave.flush();
      });
    }
    const edit = (title: string) => ({ site, past }: History) => ({
      site: titled(title, site),
      past: [...past, site],
    });
    const undo = ({ past }: History) => ({ site: restoreSite(past.at(-1)!).site, past: past.slice(0, -1) });

    await visit((now) => edit("Three")(edit("Two")(edit("One")(now))));
    await visit(undo);
    expect((await getSite(maya, siteId))?.site.info.title).toBe("Two");
    await visit((now) => edit("Four")(undo(now)));
    const saved = await getSite(maya, siteId);
    expect(saved?.site.info.title).toBe("Four");
    expect(titles(saved)).toEqual(["Page 0", "One"]);
    await visit((now) => undo(undo(now)));
    expect(await getSite(maya, siteId)).toMatchObject({ site: pages[0], past: [] });
  });
});

describe("ownership", () => {
  test("someone else can't list, open, preview or save a site", async () => {
    expect(await listSites(sam)).toEqual([]);
    expect(await getSite(sam, siteId)).toBeNull();
    expect(await getDraft(sam, siteId)).toBeNull();
    const save = change();
    expect(await saveSite(sam, save)).toMatchObject({ status: "refused" });
    expect(await getSite(maya, siteId)).toEqual({ site: pages[0], revision: 0, past: [], build: null, publication: draftOnly });

    // Not even with the id of a save that got through.
    await saveSite(maya, save);
    expect(await saveSite(sam, save)).toMatchObject({ status: "refused" });
  });

  test("lists only the user's own sites, the one edited last first", async () => {
    const second = await createSite(maya, titled("Second"));
    await createSite(sam, titled("Sam's"));
    expect((await listSites(maya)).map(({ id }) => id)).toEqual([second, siteId]);
    await saveSite(maya, change());
    const notLive = { slug: null, publishedRevision: null };
    expect(await listSites(maya)).toEqual([
      { id: siteId, title: "Page 1", revision: 1, updatedAt: expect.any(Date), ...notLive },
      { id: second, title: "Second", revision: 0, updatedAt: expect.any(Date), ...notLive },
    ]);
  });
});

describe("what comes from a browser", () => {
  const unsafe = {
    ...pages[1],
    sections: [
      {
        id: "intro",
        name: "Intro",
        hidden: false,
        html: '<p onclick="steal()">Hi<script>steal()</script></p><iframe src="https://evil.example"></iframe>',
      },
    ],
  };

  test("unsafe HTML is stored clean, in the page and in its undo steps", async () => {
    expect(await saveSite(maya, change({ draft: unsafe, added: [unsafe] }))).toMatchObject({ status: "saved" });
    const clean = /^<p data-id="\w+">Hi<\/p>$/;
    // Straight from the tables, because `getSite` cleans what it reads.
    const { Site: sites, Version: versions } = database().orm.public;
    const stored = [
      ...(await sites.select("draft").where({ id: siteId }).all()),
      ...(await versions.select("draft").where({ siteId }).all()),
    ];
    expect(stored).toHaveLength(2);
    for (const { draft } of stored) expect((draft as Site).sections[0].html).toMatch(clean);

    const saved = (await getSite(maya, siteId))!;
    for (const { sections } of [saved.site, ...saved.past]) expect(sections[0].html).toMatch(clean);
  });

  test.each([
    ["nothing", () => undefined],
    ["text", () => "save"],
    ["no site id", () => change({ siteId: undefined })],
    ["a made-up site id", () => change({ siteId: "1 or 1=1" })],
    ["a made-up save id", () => change({ saveId: "x".repeat(5000) })],
    ["a revision that isn't a number", () => change({ revision: "0" })],
    ["a negative revision", () => change({ revision: -1 })],
    ["part of an undo", () => change({ undone: 0.5 })],
    ["too many undo steps", () => change({ added: pages.slice(0, 21) })],
    ["undo steps that aren't a list", () => change({ added: { length: 1 } })],
    ["no page", () => change({ draft: null })],
    ["a broken undo step", () => change({ added: [pages[0], null] })],
    ["a page that's too big", () => change({ draft: big(51_000) })],
    ["an undo step that's too big", () => change({ added: [big(51_000)] })],
  ])("refuses %s, and changes nothing", async (_name, input) => {
    expect(await saveSite(maya, input())).toMatchObject({ status: "refused", reason: expect.any(String) });
    expect(await getSite(maya, siteId)).toEqual({ site: pages[0], revision: 0, past: [], build: null, publication: draftOnly });
  });

  test("saves 20 steps of nearly the largest size", async () => {
    const page = big(49_000);
    expect(await saveSite(maya, change({ draft: page, added: Array(20).fill(page) }))).toMatchObject({
      status: "saved",
    });
  });

  test("a site id that isn't one finds nothing", async () => {
    expect(await getSite(maya, "sample")).toBeNull();
    expect(await getDraft(maya, "\0")).toBeNull();
  });
});

test("starting the same build again gives the same site, and never someone else's", async () => {
  const id = crypto.randomUUID();
  const both = await Promise.all([createBuild(maya, "A prompt", id), createBuild(maya, "A prompt", id)]);
  expect([...both, await createBuild(maya, "A prompt", id)]).toEqual([id, id, id]);
  expect(await createBuild(maya, "A prompt")).not.toBe(id);
  await expect(createBuild("user_sam", "Mine", id)).rejects.toThrow();
  await expect(createBuild(maya, "A prompt", "sample")).rejects.toThrow();
  expect((await getSite(maya, id))?.build?.prompt).toBe("A prompt");
});

/** Three sections with this much text each. */
function big(length: number): Site {
  const html = `<p>${"a".repeat(length)}</p>`;
  return newSite({ sections: ["One", "Two", "Three"].map((name) => ({ name, html })) }).site;
}
