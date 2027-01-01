import "server-only";
import { or } from "@prisma/orm-postgres/orm-client";
import { database } from "@/lib/db";
import { MAX_UNDO, type Save, type SaveResult } from "./autosave";
import { restoreSite } from "./change";
import { SiteError, type Site } from "./types";

/*
 * Where sites are kept. Nothing else reads or writes these tables. Every function takes the
 * signed-in user's id and looks only at what they own, so someone else's site is the same as one
 * that doesn't exist.
 */

export type SiteSummary = { id: string; title: string; revision: number; updatedAt: Date };
/** `past` is what Undo goes back to, oldest first. */
export type SavedSite = { site: Site; revision: number; past: Site[] };

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** What's stored went through this too. Doing it again covers rules added since. */
const read = (draft: unknown) => restoreSite(draft as Site).site;

/** The user's sites, the one edited last first. */
export async function listSites(userId: string): Promise<SiteSummary[]> {
  const { sql, query } = database();
  // The title is taken out in the database, because the drafts can be large.
  const plan = sql.public.Site.select("id", "revision", "updatedAt")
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
    .orm.public.Site.select("draft", "revision")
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
    }
  );
}

/** Saves a new site for this user and returns its id. */
export async function createSite(userId: string, site: Site): Promise<string> {
  const { id } = await database()
    .orm.public.Site.select("id")
    .create({ userId, draft: read(site) });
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
    if (undone === 0 && added.length === 0) return true;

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
