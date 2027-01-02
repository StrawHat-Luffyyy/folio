import "server-only";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { monthOf } from "@/lib/billing/plan";
import { database } from "@/lib/db";
import { MAX_UNDO, type Save, type SaveResult } from "./autosave";
import { isFinished, readBuild, type Build } from "./build";
import { createSite as newSite, restoreSite, setPageInfo } from "./change";
import { imagePath, imageProblems } from "./image";
import { slugProblem, slugProblems } from "./slug";
import type { TemplateId } from "./templates/list";
import { SiteError, type PageInfo, type Site } from "./types";

/*
 * Where sites are kept. Nothing else reads or writes these tables. Every function takes the
 * signed-in user's id and looks only at what they own, so someone else's site is the same as one
 * that doesn't exist. Only `getPublished` is for everyone, and it gives no more than the live copy.
 */

export type Publication = {
  /** Kept while the site isn't live. Null until the first publish. */
  slug: string | null;
  /** The revision that visitors see, or null if the site isn't live. */
  publishedRevision: number | null;
};
export type SiteSummary = Publication & { id: string; title: string; revision: number; updatedAt: Date };
/** `past` is what Undo goes back to, oldest first. */
export type SavedSite = { site: Site; revision: number; past: Site[]; build: Build | null; publication: Publication };

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** What's stored went through this too. Doing it again covers rules added since. */
const read = (draft: unknown) => restoreSite(draft as Site).site;

/** The user's sites, the one edited last first. */
export async function listSites(userId: string): Promise<SiteSummary[]> {
  const { sql, query } = database();
  // The title is taken out in the database, because the drafts can be large.
  const plan = sql.public.Site.select("id", "revision", "updatedAt", "slug", "publishedRevision")
    .select("title", (site, fns) => fns.raw`${site.draft}->'info'->>'title'`.returns("pg/text@1"))
    .where((site, fns) => fns.eq(site.userId, userId))
    .orderBy((site) => site.updatedAt, { direction: "desc" })
    .build();
  return query(plan);
}

/** One site as it is now, without its undo steps. */
export async function getDraft(userId: string, siteId: string): Promise<Site | null> {
  if (!ID.test(siteId)) return null;
  const row = await database()
    .orm.public.Site.select("draft")
    .where({ id: siteId, userId })
    .first();
  return row && read(row.draft);
}

/** One site with everything the editor needs to carry on. */
export async function getSite(userId: string, siteId: string): Promise<SavedSite | null> {
  if (!ID.test(siteId)) return null;
  const row = await database()
    .orm.public.Site.select("draft", "revision", "build", "slug", "publishedRevision")
    // In the same query, so a save in between can't leave the two out of step.
    .include("versions", (version) =>
      version.select("draft").orderBy((v) => v.number.asc()),
    )
    .where({ id: siteId, userId })
    .first();
  return (
    row && {
      site: read(row.draft),
      revision: row.revision,
      past: row.versions.map(({ draft }) => read(draft)),
      build: readBuild(row.build),
      publication: { slug: row.slug, publishedRevision: row.publishedRevision },
    }
  );
}

/**
 * Saves a new site for this user and returns its id. The browser can pick the id, so that sending
 * the same one again, when the answer got lost, gives the site it made the first time.
 */
export const createSite = (userId: string, site: Site, id: string = crypto.randomUUID()): Promise<string> =>
  makeOnce(userId, id, { draft: read(site) });

async function makeOnce(userId: string, id: string, fields: { draft: Site; build?: Build }): Promise<string> {
  if (!isId(id)) throw new Error("That isn't a site id.");
  const isMade = () => database().orm.public.Site.select("id").where({ id, userId }).first();
  if (await isMade()) return id;
  try {
    await database().orm.public.Site.select("id").create({ id, userId, ...fields });
  } catch (error) {
    // The first one was still being made.
    if (!(await isMade())) throw error;
  }
  return id;
}

/** Saves what changed in the editor. `input` comes straight from a browser. */
export async function saveSite(userId: string, input: unknown): Promise<SaveResult> {
  if (!isSave(input)) return { status: "refused", reason: "Folio didn’t understand this change." };
  const { siteId, saveId, revision, undone } = input;
  let draft: Site;
  let added: Site[];
  try {
    draft = read(input.draft);
    added = input.added.map(read);
  } catch (error) {
    if (error instanceof SiteError) return { status: "refused", reason: error.message };
    throw error;
  }

  const mine = { id: siteId, userId };
  const next = revision + 1;
  const isSaved = await database().transaction(async ({ orm }) => {
    // One statement checks and writes, so of two saves at the same time only one gets through.
    const count = await orm.public.Site.where({ ...mine, revision }).updateAndCount({
      draft,
      revision: next,
      lastSaveId: saveId,
      updatedAt: new Date(),
    });
    if (count === 0) return false;
    await changeSteps(orm, siteId, undone, added);
    return true;
  });
  if (isSaved) return { status: "saved", revision: next };

  const now = await database()
    .orm.public.Site.select("revision", "lastSaveId")
    .where(mine)
    .first();
  if (!now) return { status: "refused", reason: "This site isn’t in your account." };
  // This very save got through before, and only the answer was lost.
  if (now.lastSaveId === saveId && now.revision === next) return { status: "saved", revision: next };
  return { status: "conflict" };
}

type Transaction = Parameters<Parameters<ReturnType<typeof database>["transaction"]>[0]>[0];

/** Takes off the newest undo steps and adds others, keeping no more than `MAX_UNDO`. */
async function changeSteps(orm: Transaction["orm"], siteId: string, undone: number, added: Site[]) {
  if (undone === 0 && added.length === 0) return;
  const steps = await orm.public.Version.select("number")
    .where({ siteId })
    .orderBy((v) => v.number.asc())
    .all();
  const kept = steps.slice(0, Math.max(steps.length - undone, 0));
  const last = kept.at(-1)?.number ?? 0;
  const first = last + added.length - MAX_UNDO;
  await orm.public.Version.where({ siteId })
    .where((v) => or(v.number.gt(last), v.number.lte(first)))
    .deleteAndCount();
  if (added.length > 0) {
    await orm.public.Version.createAndCount(
      added.map((step, i) => ({ siteId, number: last + i + 1, draft: step })),
    );
  }
}

/* Publishing. Visitors only ever get the copy that is made here, never the draft. */

export type SiteDetails = Publication & { info: PageInfo; revision: number };

/** What a site's settings show. */
export async function getDetails(userId: string, siteId: string): Promise<SiteDetails | null> {
  if (!ID.test(siteId)) return null;
  const row = await database()
    .orm.public.Site.select("draft", "revision", "slug", "publishedRevision")
    .where({ id: siteId, userId })
    .first();
  if (!row) return null;
  const { draft, ...details } = row;
  return { ...details, info: read(draft).info };
}

/** What an address shows to anyone who opens it, or null if nothing is live there. The owner is for our server only. */
export async function getPublished(slug: string): Promise<{ id: string; ownerId: string; site: Site; revision: number } | null> {
  if (slugProblem(slug)) return null;
  const row = await database()
    .orm.public.Site.select("id", "userId", "published", "publishedRevision")
    .where({ slug })
    .first();
  if (!row || row.published === null || row.publishedRevision === null) return null;
  return { id: row.id, ownerId: row.userId, site: read(row.published), revision: row.publishedRevision };
}

/** Whether this site could have that address. Another one can still be faster. */
export async function isSlugFree(siteId: string, slug: string): Promise<boolean> {
  const owner = await database().orm.public.Site.select("id").where({ slug }).first();
  return owner === null || owner.id === siteId;
}

type Refused = { status: "refused"; reason: string };
const refused = (reason: string): Refused => ({ status: "refused", reason });
const notYours = "This site isn’t in your account.";
const stillBuilding = "The AI is still building this site. Try again when it’s done.";
const changedElsewhere = "This site was changed somewhere else, such as in another tab. Reload the page, then try again.";

export type PublishResult =
  /** `isNew` is false if this very page was live already. */
  | { status: "published"; slug: string; isNew: boolean; isFirst: boolean }
  /** Someone has that address, or it can't be one. */
  | { status: "address"; reason: string }
  | Refused;

/**
 * Makes the saved draft live. `revision` is the one the user is looking at, so that nothing they
 * haven't seen goes out. `slug` is only used for a site that has no address yet.
 */
export async function publishSite(
  userId: string,
  siteId: string,
  revision: number,
  slug?: string,
): Promise<PublishResult> {
  if (!ID.test(siteId)) return refused(notYours);
  const mine = { id: siteId, userId };
  const { Site: sites } = database().orm.public;
  const now = await sites
    .select("draft", "revision", "slug", "publishedRevision", "publishedAt")
    .where(mine)
    .first();
  if (!now) return refused(notYours);
  if (now.revision !== revision) return refused(changedElsewhere);
  const address = now.slug ?? slug;
  const problem = slugProblem(address);
  if (address === undefined || problem) return { status: "address", reason: problem ?? slugProblems.short };
  if (now.publishedRevision === revision) {
    return { status: "published", slug: address, isNew: false, isFirst: false };
  }
  if (await isBuilding(userId, siteId)) return refused(stillBuilding);

  const published = read(now.draft);
  if (published.sections.every(({ hidden }) => hidden)) {
    return refused("There’s nothing on the page yet. Add or show a section first.");
  }
  const isFirst = now.publishedAt === null;
  let count: number;
  try {
    // Only if nobody published it or changed its address since it was read. So of two publishes at the
    // same time one counts, and the address we give back is the one it has.
    count = await sites
      .where({ ...mine, revision })
      .where((site) => (now.slug === null ? site.slug.isNull() : site.slug.eq(now.slug)))
      .where((site) => (now.publishedAt === null ? site.publishedAt.isNull() : site.publishedAt.eq(now.publishedAt)))
      .where((site) =>
        now.publishedRevision === null
          ? site.publishedRevision.isNull()
          : site.publishedRevision.eq(now.publishedRevision),
      )
      .updateAndCount({
        published,
        publishedRevision: revision,
        publishedAt: new Date(),
        ...(now.slug === null && { slug: address }),
      });
  } catch (error) {
    if (await isSlugFree(siteId, address)) throw error;
    return { status: "address", reason: slugProblems.taken };
  }
  // Something else came first. Looking again says what.
  if (count === 0) return publishSite(userId, siteId, revision, slug);
  return { status: "published", slug: address, isNew: true, isFirst };
}

/** Takes a site off the web. It keeps its address. False if it isn't this user's. */
export async function unpublishSite(userId: string, siteId: string): Promise<boolean> {
  if (!ID.test(siteId)) return false;
  const count = await database()
    .orm.public.Site.where({ id: siteId, userId })
    .updateAndCount({ published: null, publishedRevision: null });
  return count > 0;
}

/** Gives a site another address. The old one is free for anyone from then on. */
export async function changeSlug(
  userId: string,
  siteId: string,
  slug: string,
): Promise<{ status: "changed" } | Refused> {
  const problem = slugProblem(slug);
  if (problem) return refused(problem);
  if (!ID.test(siteId)) return refused(notYours);
  try {
    const count = await database().orm.public.Site.where({ id: siteId, userId }).updateAndCount({ slug });
    return count > 0 ? { status: "changed" } : refused(notYours);
  } catch (error) {
    if (await isSlugFree(siteId, slug)) throw error;
    return refused(slugProblems.taken);
  }
}

/**
 * Saves the title and description as one more edit of the draft, which Undo can take back. `revision`
 * is the one the user is looking at, as in `publishSite`, because publishing often follows right after.
 */
export async function savePageInfo(
  userId: string,
  siteId: string,
  revision: number,
  info: PageInfo,
): Promise<{ status: "saved"; revision: number } | Refused> {
  const row = ID.test(siteId)
    ? await database().orm.public.Site.select("draft", "revision").where({ id: siteId, userId }).first()
    : null;
  if (!row) return refused(notYours);
  if (row.revision !== revision) return refused(changedElsewhere);
  // The build would take this for someone else's change, and stop.
  if (await isBuilding(userId, siteId)) return refused(stillBuilding);
  const before = read(row.draft);
  let draft: Site;
  try {
    draft = setPageInfo(before, { title: info.title, description: info.description }).site;
  } catch (error) {
    if (error instanceof SiteError) return refused(error.message);
    throw error;
  }
  const save = { siteId, saveId: crypto.randomUUID(), revision, draft, undone: 0, added: [before] };
  const result = await saveSite(userId, save);
  return result.status === "saved" ? result : refused(result.status === "refused" ? result.reason : changedElsewhere);
}

/** Deletes a site for good, with its live copy and undo steps. False if it isn't this user's. */
export async function deleteSite(userId: string, siteId: string): Promise<boolean> {
  if (!ID.test(siteId)) return false;
  return (await database().orm.public.Site.where({ id: siteId, userId }).deleteAndCount()) > 0;
}

/* AI builds and requests. */

/** Whether this can be the id of a new site. */
export const isId = (id: unknown): id is string => typeof id === "string" && ID.test(id);

/** Makes an empty site for the AI to build from this prompt, in a template's design if there is one. */
export function createBuild(
  userId: string,
  prompt: string,
  id: string = crypto.randomUUID(),
  template?: TemplateId,
): Promise<string> {
  const build: Build = { requestId: crypto.randomUUID(), prompt, template, brief: null, done: 0, activeMs: 0 };
  return makeOnce(userId, id, { draft: newSite({ info: { title: "New site" } }).site, build });
}

/**
 * Saves the page together with how far its build is. Returns the new revision, or null if the site
 * was saved from somewhere else in the meantime. The last section also completes the request, in the
 * same transaction, so a finished page can't leave it open.
 */
export async function saveBuild(
  userId: string,
  siteId: string,
  { revision, site, build, step }: { revision: number; site: Site; build: Build; step?: Site },
): Promise<number | null> {
  const draft = read(site);
  const now = new Date();
  const isSaved = await database().transaction(async ({ orm }) => {
    const count = await orm.public.Site.where({ id: siteId, userId, revision }).updateAndCount({
      draft,
      build,
      revision: revision + 1,
      lastSaveId: null,
      updatedAt: now,
    });
    if (count === 0) return false;
    if (step) await changeSteps(orm, siteId, 0, [step]);
    await orm.public.AiUsage.where({ id: build.requestId, userId }).updateAndCount({
      // Shows that the request is still going.
      updatedAt: now,
      ...(isFinished(build) && { status: "completed" }),
    });
    return true;
  });
  return isSaved ? revision + 1 : null;
}

type AiRequest = { id: string; userId: string; siteId: string; kind: "build" | "edit" };

/** The host ends every request after five minutes, so one this old has died. */
const STALE_AFTER = 6 * 60_000;
const isStale = () => new Date(Date.now() - STALE_AFTER);

/**
 * Whether a build of this site can still save. Ask this before loading the site: after a no, what is
 * loaded is the last of it.
 */
export async function isBuilding(userId: string, siteId: string): Promise<boolean> {
  const running = await database()
    .orm.public.AiUsage.select("id")
    .where({ userId, siteId, kind: "build", status: "reserved" })
    .where((request) => request.updatedAt.gte(isStale()))
    .first();
  return running !== null;
}

type Usage = Transaction["orm"]["public"]["AiUsage"];

/** How many AI edits this user has used this month. One that is still running counts, one that failed doesn't. */
export const usedEdits = (userId: string): Promise<number> => countEdits(database().orm.public.AiUsage, userId, new Date());

async function countEdits(usage: Usage, userId: string, now: Date): Promise<number> {
  const counted = await usage
    .select("id")
    .where({ userId, month: monthOf(now) })
    .where(({ status, updatedAt }) =>
      or(status.eq("completed"), and(status.eq("reserved"), updatedAt.gte(isStale()))),
    )
    .all();
  return counted.length;
}

/**
 * Reserves an AI request before a model is called, if the user has one left of their `limit` this
 * month. One that failed can be taken up again. It is "busy" when it is already running or done, so
 * that two tabs can't do the same work twice.
 */
export function reserveRequest(
  { id, userId, siteId, kind }: AiRequest,
  limit: number,
): Promise<"reserved" | "busy" | "limit"> {
  return database().transaction(async (tx) => {
    // One at a time for each user, until this transaction ends. Otherwise requests at the same moment
    // would all count the same number and could pass the limit together.
    await tx.query(
      tx.raw.sql`SELECT pg_advisory_xact_lock(hashtextextended(${userId}::text, 0))::text AS locked`
        .returnsRow({ locked: "pg/text@1" })
        .build(),
    );
    const now = new Date();
    const { AiUsage } = tx.orm.public;
    const last = await AiUsage.select("userId", "siteId", "kind", "status", "updatedAt").where({ id }).first();
    if (last) {
      const isMine = last.userId === userId && last.siteId === siteId && last.kind === kind;
      const isOpen = last.status === "failed" || (last.status === "reserved" && last.updatedAt < isStale());
      if (!isMine || !isOpen) return "busy";
    }
    if ((await countEdits(AiUsage, userId, now)) >= limit) return "limit";

    const reservation = { month: monthOf(now), status: "reserved", updatedAt: now };
    if (!last) {
      await AiUsage.select("id").create({ id, userId, siteId, kind, ...reservation });
      return "reserved";
    }
    // The last try can still have finished since it was read.
    const count = await AiUsage.where({ id, status: last.status, updatedAt: last.updatedAt }).updateAndCount(reservation);
    return count > 0 ? "reserved" : "busy";
  });
}

/** Says how a reserved request ended. */
export async function finishRequest(userId: string, id: string, status: "completed" | "failed") {
  await database()
    .orm.public.AiUsage.where({ id, userId, status: "reserved" })
    .updateAndCount({ status, updatedAt: new Date() });
}

/* Uploaded images. The files are in Vercel Blob, and image-store.ts looks after them. */

const DAY = 24 * 60 * 60_000;
/** Our own limits keep one person from using up the whole Blob store. The messages name them too. */
export const MAX_IMAGES_A_DAY = 100;
export const MAX_IMAGES_A_SITE = 60;

export async function ownsSite(userId: string, siteId: string): Promise<boolean> {
  if (!ID.test(siteId)) return false;
  return (await database().orm.public.Site.select("id").where({ id: siteId, userId }).first()) !== null;
}

/**
 * Makes room for one more image and returns its id. Ask `ownsSite` first. On a full site, it gives
 * the images nobody uses any more to `deleteFiles`.
 */
export async function reserveImage(
  userId: string,
  siteId: string,
  bytes: number,
  deleteFiles: (ids: string[]) => Promise<void>,
): Promise<string> {
  const { Image } = database().orm.public;
  const id = crypto.randomUUID();
  const yesterday = new Date(Date.now() - DAY);
  // First in, then counted. The other way round, uploads at the same time could all pass the limit.
  await Image.select("id").create({ id, siteId, userId, bytes, createdAt: new Date() });
  const refuse = async (reason: string) => {
    await Image.where({ id }).deleteAndCount();
    throw new SiteError(reason);
  };

  const today = await Image.select("id").where({ userId }).where((image) => image.createdAt.gte(yesterday)).all();
  if (today.length > MAX_IMAGES_A_DAY) return refuse(imageProblems.today);

  const onSite = await Image.select("id", "createdAt").where({ siteId }).all();
  if (onSite.length <= MAX_IMAGES_A_SITE) return id;
  // A new one may not be in a saved page yet.
  const old = onSite.filter(({ createdAt }) => createdAt < yesterday).map((image) => image.id);
  const unused = await withoutUsed(userId, siteId, old);
  if (unused.length > 0) {
    // The files first. If that fails, the entries are still here for the next try.
    await deleteFiles(unused);
    await Image.where({ siteId }).where((image) => or(...unused.map((one) => image.id.eq(one)))).deleteAndCount();
  }
  return onSite.length - unused.length > MAX_IMAGES_A_SITE ? refuse(imageProblems.full) : id;
}

/**
 * Leaves out the images that are on the page, on its live copy or that Undo can bring back.
 */
async function withoutUsed(userId: string, siteId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const site = await database()
    .orm.public.Site.select("draft", "published")
    .include("versions", (version) => version.select("draft"))
    .where({ id: siteId, userId })
    .first();
  if (!site) return [];
  const pages = JSON.stringify(site);
  return ids.filter((id) => !pages.includes(imagePath(siteId, id)));
}

/**
 * Clears the images left over from this user's deleted sites. `deleteFiles` gets them first, as in
 * `reserveImage`, so what fails is still here for the next try.
 */
export async function deleteLeftovers(userId: string, deleteFiles: (siteId: string, ids: string[]) => Promise<void>) {
  const { Image, Site: sites } = database().orm.public;
  // An upload can still be storing its file. Its entry stays until that is over, and goes the next time.
  const before = isStale();
  // The images before the sites. The other way round, those of a brand new site would look left over.
  const images = await Image.select("id", "siteId").where({ userId }).all();
  if (images.length === 0) return;
  const kept = new Set((await sites.select("id").where({ userId }).all()).map(({ id }) => id));
  const gone = Map.groupBy(images.filter(({ siteId }) => !kept.has(siteId)), ({ siteId }) => siteId);
  for (const [siteId, left] of gone) {
    await deleteFiles(siteId, left.map(({ id }) => id));
    await Image.where({ siteId, userId }).where((image) => image.createdAt.lt(before)).deleteAndCount();
  }
}

/** Whether it has the shape of a save. The pages in it are checked by `restoreSite`. */
function isSave(input: unknown): input is Save {
  if (typeof input !== "object" || input === null) return false;
  const { siteId, saveId, revision, undone, added } = input as Record<keyof Save, unknown>;
  return (
    typeof siteId === "string" &&
    ID.test(siteId) &&
    typeof saveId === "string" &&
    ID.test(saveId) &&
    isCount(revision, 2 ** 31 - 2) &&
    isCount(undone, MAX_UNDO) &&
    Array.isArray(added) &&
    added.length <= MAX_UNDO
  );
}

const isCount = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
