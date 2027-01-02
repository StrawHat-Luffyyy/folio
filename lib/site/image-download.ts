import "server-only";
import { lookup } from "node:dns";
import type { IncomingMessage } from "node:http";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { imageAddress, imageProblems, MAX_UPLOAD } from "./image";
import { SiteError } from "./types";

/*
 * Gets an image from an address that someone pasted. Our server is the one asking, so without care
 * it could be sent to places that only it can reach. What comes back is as unknown as an uploaded
 * file, and goes the same way: image-store.ts makes a copy, and only that is kept.
 */

const LIMIT = 15_000;
const MAX_REDIRECTS = 3;

/** Private networks, this machine, cloud servers' own settings, and other ranges that aren't public. */
const closed = new BlockList();
for (const range of (
  "0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.0.0.0/24 192.0.2.0/24 " +
  "192.88.99.0/24 192.168.0.0/16 198.18.0.0/15 198.51.100.0/24 203.0.113.0/24 224.0.0.0/3"
).split(" ")) {
  const [start, bits] = range.split("/");
  closed.addSubnet(start, Number(bits), "ipv4");
}
// The ones here can hold an IPv4 address, or are for examples and tests.
for (const range of "2001::/23 2001:db8::/32 2002::/16 3fff::/20".split(" ")) {
  const [start, bits] = range.split("/");
  closed.addSubnet(start, Number(bits), "ipv6");
}
/** All public IPv6 addresses are in here. Private ones and IPv4 written as IPv6 are not. */
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  if (address.includes("%")) return false;
  const version = isIP(address);
  if (version === 4) return !closed.check(address, "ipv4");
  return version === 6 && publicV6.check(address, "ipv6") && !closed.check(address, "ipv6");
}

/**
 * Looks up a name for a connection that is being made. The connection goes to exactly the addresses
 * checked here, so a name can't pass the check and then point somewhere else.
 */
const publicOnly: LookupFunction = (name, options, done) => {
  lookup(name, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "");
    if (!found.length || !found.every(({ address }) => isPublicAddress(address))) {
      return done(new Error("Not a public address"), "");
    }
    if (options.all) done(null, found);
    else done(null, found[0].address, found[0].family);
  });
};

/** Downloads what is at a pasted address. A `SiteError` says why it can't be used. */
export async function downloadImage(pasted: string, signal: AbortSignal): Promise<Uint8Array> {
  const limited = AbortSignal.any([signal, AbortSignal.timeout(LIMIT)]);
  let address = imageAddress(pasted);
  try {
    for (let asked = 0; address && asked <= MAX_REDIRECTS; asked++) {
      const response = await ask(address, limited);
      try {
        const { statusCode = 0, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
          // Held to the same rules as the pasted one.
          address = URL.canParse(headers.location, address)
            ? imageAddress(new URL(headers.location, address).href)
            : null;
          continue;
        }
        if (statusCode !== 200) break;
        if (/^\s*(text\/html|application\/xhtml)/i.test(headers["content-type"] ?? "")) {
          throw new SiteError(imageProblems.page);
        }
        if (Number(headers["content-length"]) > MAX_UPLOAD) throw new SiteError(imageProblems.size);
        return await readUpToLimit(response);
      } finally {
        response.destroy();
      }
    }
  } catch (error) {
    if (error instanceof SiteError || signal.aborted) throw error;
  }
  // One answer for all the rest, so it can't be used to find out what our server can reach.
  throw new SiteError(imageProblems.address);
}

function ask(address: string, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    request(
      address,
      {
        // A connection of its own, so none is shared that wasn't checked.
        agent: false,
        lookup: publicOnly,
        signal,
        headers: {
          // Some hosts pick the format by this, and refuse requests that don't say what they are.
          Accept: "image/webp,image/png,image/jpeg",
          "Accept-Encoding": "identity",
          "User-Agent": "Mozilla/5.0 (compatible; ImageImport/1.0)",
        },
      },
      resolve,
    )
      .on("error", reject)
      // A host can also end it without an answer or an error, by switching to another protocol.
      .on("close", () => reject(new Error("Closed without an answer")))
      .end();
  });
}

/** Counts what really arrives. The length that a sender says it has can be wrong or missing. */
export async function readUpToLimit(source: AsyncIterable<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let size = 0;
  // Leaving the loop early also stops the sender.
  for await (const part of source) {
    size += part.length;
    if (size > MAX_UPLOAD) throw new SiteError(imageProblems.size);
    parts.push(part);
  }
  return Buffer.concat(parts);
}
