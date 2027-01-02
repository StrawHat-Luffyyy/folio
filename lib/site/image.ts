import { z } from "zod";

/*
 * What the browser and the server both know about uploaded images: which files are fine, where
 * they end up and what to say when one can't be used. The server's half is image-store.ts.
 */

/** In bytes. A request to our host can be 4.5 MB at most. */
export const MAX_UPLOAD = 4 * 1024 * 1024;
/** For a file input. Phones turn their own formats into one of these. */
export const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

export const imageProblems = {
  type: "That file type doesn’t work here. Use a JPG, PNG or WebP.",
  size: "That image is over 4 MB. Choose a smaller one.",
  unreadable: "That image couldn’t be read. Try saving it again or use another one.",
  address: "We couldn’t get an image from that address. Save it to your device and upload it instead.",
  page: "That address opens a web page, not an image. Right-click the image and choose “Copy image address”.",
  failed: "Your image couldn’t be uploaded. Try again in a moment.",
  today: "You’ve uploaded 100 images in the last 24 hours. Try again tomorrow.",
  full: "This site has 60 images already. The ones you stopped using make room after a day.",
  signedOut: "You’re logged out. Log in again, then try again.",
  offline: "The connection was lost. Try again.",
  gone: "This site isn’t in your account.",
} as const;

/** Whether a file is a JPG, PNG or WebP. Its first bytes say so, whatever its name is. */
export function isImage(bytes: Uint8Array): boolean {
  const has = (at: number, ...expected: number[]) => expected.every((byte, i) => bytes[at + i] === byte);
  return (
    has(0, 0xff, 0xd8, 0xff) ||
    has(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ||
    // RIFF, the file's length, WEBP
    (has(0, 0x52, 0x49, 0x46, 0x46) && has(8, 0x57, 0x45, 0x42, 0x50))
  );
}

/** What the body of a request is when it's the address of an image, and not the image itself. */
export const ADDRESS_TYPE = "text/uri-list";

const MAX_ADDRESS = 4000;

/**
 * The address to get an image from, or null if it isn't one we'd ask. Only public names on the
 * normal port, and always encrypted. Where a name leads is checked in image-download.ts.
 */
export function imageAddress(typed: string): string | null {
  const text = typed.trim();
  if (text.length > MAX_ADDRESS) return null;
  const full = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text.replace(/^\/\//, "")}`;
  if (!URL.canParse(full)) return null;
  const url = new URL(full);
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) return null;
  // Whatever way an IP address is written, `URL` turns it into four numbers or puts it in brackets.
  if (!url.hostname.includes(".") || /^[\d.]+$|^\[/.test(url.hostname)) return null;
  url.protocol = "https:";
  url.hash = "";
  // Encoding can make it longer. What is returned here has to pass when it is checked again.
  return url.href.length > MAX_ADDRESS ? null : url.href;
}

/** Where our uploads are, or null without a Blob store. next.config.ts works out the host. */
export function uploadsUrl(): string | null {
  const host = process.env.NEXT_PUBLIC_BLOB_HOST;
  return host ? `https://${host}/sites/` : null;
}

/** An uploaded image's path in the store. */
export const imagePath = (siteId: string, id: string) => `sites/${siteId}/${id}.webp`;

const uuid = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const uploadPath = new RegExp(`^${uuid}/${uuid}\\.webp$`);

/** Whether an address is exactly one that an upload to our store gets. */
export function isUpload(src: string): boolean {
  const base = uploadsUrl();
  return base !== null && src.startsWith(base) && uploadPath.test(src.slice(base.length));
}

export type UploadedImage = { src: string; width: number; height: number };

/** What the server answers. */
export const uploadAnswer = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("uploaded"),
    src: z.string(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  z.object({ status: z.literal("problem"), problem: z.string() }),
]);
export type UploadAnswer = z.infer<typeof uploadAnswer>;
