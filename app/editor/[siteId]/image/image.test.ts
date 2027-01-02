import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { database } from "@/lib/db";
import { addImage } from "@/lib/site/edit";
import { imageProblems, isUpload, MAX_UPLOAD, type UploadAnswer } from "@/lib/site/image";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite, getSite, MAX_IMAGES_A_DAY, MAX_IMAGES_A_SITE, saveSite } from "@/lib/site/store";
import { POST } from "./route";

const blob = vi.hoisted(() => ({
  files: new Map<string, Buffer>(),
  deleted: [] as string[],
  error: null as Error | null,
}));
vi.mock("@vercel/blob", () => ({
  put: async (path: string, data: Buffer) => {
    if (blob.error) throw blob.error;
    blob.files.set(path, data);
    return { url: `https://${process.env.NEXT_PUBLIC_BLOB_HOST}/${path}` };
  },
  del: async (paths: string[]) => {
    if (blob.error) throw blob.error;
    blob.deleted.push(...paths);
  },
}));

let signedIn: string | null;
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: signedIn }) }));
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/server", () => ({ reportServerError: reported }));

let maya: string;
let siteId: string;
beforeEach(async () => {
  maya = signedIn = `user_${randomUUID()}`;
  siteId = await createSite(maya, samplePortfolio);
  blob.files.clear();
  blob.deleted = [];
  blob.error = null;
  reported.mockClear();
});

const picture = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: "#2f4fd8" } });

const send = (body: BodyInit, headers = {}) =>
  POST(new Request("http://localhost", { method: "POST", body, headers, duplex: "half" } as RequestInit), {
    params: Promise.resolve({ siteId }),
  });
const upload = async (file: Uint8Array | string): Promise<UploadAnswer> =>
  (await send(file as BodyInit)).json();
const problem = (text: string) => ({ status: "problem", problem: text });

const { Image } = database().orm.public;
const entries = () => Image.select("id").where({ siteId }).all();
const DAYS = 24 * 60 * 60_000;
async function addEntries(count: number, { daysAgo = 0, site = siteId } = {}) {
  const ids = Array.from({ length: count }, () => randomUUID());
  const createdAt = new Date(Date.now() - daysAgo * DAYS);
  await Image.createAndCount(ids.map((id) => ({ id, siteId: site, userId: maya, bytes: 1, createdAt })));
  return ids;
}
const addressOf = (id: string) => `https://${process.env.NEXT_PUBLIC_BLOB_HOST}/sites/${siteId}/${id}.webp`;

describe("who may upload", () => {
  test.each([["signed out", null, 401], ["someone else", "user_sam", 404]])("%s: refused", async (_who, user, status) => {
    signedIn = user;
    expect((await send(new Uint8Array(await picture().png().toBuffer()))).status).toBe(status);
    expect(blob.files.size).toBe(0);
    expect(await entries()).toEqual([]);
  });
});

describe("files", () => {
  test.each(["jpeg", "png", "webp"] as const)("takes a %s and stores a WebP", async (format) => {
    const answer = await upload(await picture().toFormat(format).toBuffer());
    expect(answer).toMatchObject({ status: "uploaded", width: 60, height: 40 });
    expect(isUpload((answer as { src: string }).src)).toBe(true);
    const [[path, data]] = blob.files;
    expect(path).toMatch(new RegExp(`^sites/${siteId}/`));
    expect((await sharp(data).metadata()).format).toBe("webp");
  });

  test("leaves out where a photo was taken, turns it upright and makes it smaller", async () => {
    const photo = await picture(3000, 1500)
      .jpeg()
      .withExif({ IFD0: { Make: "SecretCamera" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    expect(await upload(photo)).toMatchObject({ width: 1000, height: 2000 });
    const [data] = blob.files.values();
    const { exif, xmp, iptc, orientation } = await sharp(data).metadata();
    expect({ exif, xmp, iptc, orientation }).toEqual({});
    expect(data.includes("SecretCamera")).toBe(false);
  });

  test.each([
    ["SVG", `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`],
    ["web page", "<!doctype html><script>alert(1)</script>"],
    ["GIF", "GIF89a\u0001\u0000\u0001\u0000"],
    ["empty file", ""],
  ])("refuses a %s, whatever it is called", async (_kind, content) => {
    const answer = await (await send(content, { "Content-Type": "image/png" })).json();
    expect(answer).toEqual(problem(imageProblems.type));
    expect(blob.files.size).toBe(0);
  });

  test("refuses a damaged image and one with code behind the right first bytes", async () => {
    const photo = await picture(400, 400).jpeg().toBuffer();
    expect(await upload(photo.subarray(0, 200))).toEqual(problem(imageProblems.unreadable));
    const fake = Buffer.concat([photo.subarray(0, 4), Buffer.from("<script>alert(1)</script>")]);
    expect(await upload(fake)).toEqual(problem(imageProblems.unreadable));
    expect(await entries()).toEqual([]);
  });

  test("refuses a small file that unpacks into too many pixels", async () => {
    const bomb = await picture(9000, 9000).png().toBuffer();
    expect(bomb.length).toBeLessThan(MAX_UPLOAD);
    expect(await upload(bomb)).toEqual(problem(imageProblems.unreadable));
  });

  test("counts what arrives, not what the request says", async () => {
    let sent = 0;
    const endless = new ReadableStream({
      pull(controller) {
        sent += 1024 * 1024;
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
    });
    const answer = await (await send(endless, { "Content-Length": "10" })).json();
    expect(answer).toEqual(problem(imageProblems.size));
    expect(sent).toBeLessThan(MAX_UPLOAD * 2);
  });
});

describe("limits", () => {
  const png = () => picture().png().toBuffer();

  test("only so many a day, also when they come at once", async () => {
    await addEntries(MAX_IMAGES_A_DAY - 1, { site: randomUUID() });
    const file = await png();
    const answers = await Promise.all([upload(file), upload(file), upload(file)]);
    expect(answers.filter(({ status }) => status === "uploaded").length).toBeLessThanOrEqual(1);
    expect(answers).toContainEqual(problem(imageProblems.today));
  });

  test("those of yesterday don't count", async () => {
    await addEntries(MAX_IMAGES_A_DAY, { site: randomUUID(), daysAgo: 1.1 });
    expect(await upload(await png())).toMatchObject({ status: "uploaded" });
  });

  test("a full site makes room, but never deletes what the page or Undo uses", async () => {
    const old = await addEntries(MAX_IMAGES_A_SITE - 1, { daysAgo: 2 });
    const [fresh] = await addEntries(1);
    const [onPage, inUndo, ...unused] = old;
    const [section] = samplePortfolio.sections;
    const withImage = (id: string) =>
      addImage(samplePortfolio, section.id, { src: addressOf(id), width: 6, height: 4 }, "wide").site;
    const save = { siteId, saveId: randomUUID(), revision: 0, draft: withImage(onPage), undone: 0, added: [withImage(inUndo)] };
    expect(await saveSite(maya, save)).toMatchObject({ status: "saved" });

    expect(await upload(await png())).toMatchObject({ status: "uploaded" });
    expect(blob.deleted.sort()).toEqual(unused.map((id) => `sites/${siteId}/${id}.webp`).sort());
    const left = (await entries()).map(({ id }) => id);
    expect(left).toHaveLength(4);
    expect(left).toEqual(expect.arrayContaining([onPage, inUndo, fresh]));
  });

  test("a site full of new images takes no more", async () => {
    await addEntries(MAX_IMAGES_A_SITE);
    expect(await upload(await png())).toEqual(problem(imageProblems.full));
    expect(blob.files.size).toBe(0);
    expect(await entries()).toHaveLength(MAX_IMAGES_A_SITE);
  });
});

test("says so and reports it when the store is down", async () => {
  blob.error = new Error("The store is down: secret details");
  expect(await upload(await picture().png().toBuffer())).toEqual(problem(imageProblems.failed));
  expect(reported).toHaveBeenCalledOnce();
});

test("an uploaded image is still on the page after saving and loading it", async () => {
  const answer = await upload(await picture().png().toBuffer());
  if (answer.status !== "uploaded") throw new Error("Not uploaded");
  const [section] = samplePortfolio.sections;
  const { site } = addImage(samplePortfolio, section.id, answer, "photo");
  const save = { siteId, saveId: randomUUID(), revision: 0, draft: site, undone: 0, added: [samplePortfolio] };
  expect(await saveSite(maya, save)).toMatchObject({ status: "saved" });
  const saved = await getSite(maya, siteId);
  expect(saved?.site).toEqual(site);
  expect(JSON.stringify(saved?.site)).toContain(answer.src);
});
