import "server-only";
import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { imagePath, imageProblems, isImage, isUpload, type UploadedImage } from "./image";
import { deleteImagesOf, reserveImage } from "./store";
import { SiteError } from "./types";

/* Puts uploaded images in Vercel Blob. What is stored is always a copy we made, never the file itself. */

/** The long side, in pixels. Enough for a full-width photo on a sharp screen. */
const MAX_SIDE = 2000;
/** Phones make photos of up to 48 megapixels. A small file can claim far more and fill the memory. */
const MAX_PIXELS = 50_000_000;
const YEAR = 365 * 24 * 60 * 60;

/**
 * Makes a WebP of an image, upright and no larger than needed. Everything else in the file is left
 * behind, such as where a photo was taken.
 */
export async function prepareImage(file: Uint8Array): Promise<{ data: Buffer; width: number; height: number }> {
  if (!isImage(file)) throw new SiteError(imageProblems.type);
  try {
    const { data, info } = await sharp(file, { limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw new SiteError(imageProblems.unreadable);
  }
}

const deleteFiles = (siteId: string, ids: string[]) => del(ids.map((id) => imagePath(siteId, id)));

/** Deletes the images of a site that is gone. If it fails, their entries stay, so we still know of them. */
export const deleteImages = (userId: string, siteId: string) =>
  deleteImagesOf(userId, siteId, (ids) => deleteFiles(siteId, ids));

/** Stores an image for one of this user's own sites. A `SiteError` says why it can't be used. */
export async function storeImage(
  userId: string,
  siteId: string,
  file: Uint8Array,
  signal?: AbortSignal,
): Promise<UploadedImage> {
  const { data, width, height } = await prepareImage(file);
  // Before the file is stored, so there is never one that we don't know of. If storing fails, the
  // entry goes like that of any other unused image.
  const id = await reserveImage(userId, siteId, data.length, (ids) => deleteFiles(siteId, ids));
  const { url } = await put(imagePath(siteId, id), data, {
    access: "public",
    contentType: "image/webp",
    cacheControlMaxAge: YEAR,
    abortSignal: signal,
  });
  // The filter would take it off the page again, so better to find out now.
  if (!isUpload(url)) throw new Error("The Blob store has another address than next.config.ts worked out.");
  return { src: url, width, height };
}
