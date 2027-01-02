import { randomUUID } from "node:crypto";
import type { LookupAddress } from "node:dns";
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type RequestListener,
  type RequestOptions,
  type Server,
} from "node:http";
import type { AddressInfo, LookupFunction } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { database } from "@/lib/db";
import { ADDRESS_TYPE, imageAddress, imageProblems, isUpload, MAX_UPLOAD, uploadAnswer, type UploadAnswer } from "@/lib/site/image";
import { isPublicAddress } from "@/lib/site/image-download";
import { samplePortfolio } from "@/lib/site/sample";
import { createSite } from "@/lib/site/store";
import { POST } from "./route";

/*
 * Importing an image from an address. The web here is one server on this machine. Names are looked
 * up in `names`, and once the code under test agrees to an address, the connection goes there.
 */

const web = vi.hoisted(() => ({ port: 0, names: {} as Record<string, string[]>, asked: [] as string[] }));
vi.mock("node:dns", async (original) => ({
  ...(await original<typeof import("node:dns")>()),
  lookup: (name: string, _options: object, done: (error: Error | null, found?: LookupAddress[]) => void) => {
    const found = web.names[name];
    if (!found) return done(new Error(`ENOTFOUND ${name}`));
    done(null, found.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })));
  },
}));
vi.mock("node:https", async () => {
  const http = await import("node:http");
  return {
    request: (address: string, options: RequestOptions, onResponse: (response: IncomingMessage) => void) => {
      const { hostname, pathname, search } = new URL(address);
      const lookup: LookupFunction = (name, how, done) =>
        options.lookup!(name, how, (error) => {
          if (error) done(error, "");
          else if (how.all) done(null, [{ address: "127.0.0.1", family: 4 }]);
          else done(null, "127.0.0.1", 4);
        });
      return http.request({ ...options, lookup, hostname, port: web.port, path: pathname + search }, onResponse);
    },
  };
});

const stored = vi.hoisted(() => new Map<string, Buffer>());
vi.mock("@vercel/blob", () => ({
  put: async (path: string, data: Buffer) => {
    stored.set(path, data);
    return { url: `https://${process.env.NEXT_PUBLIC_BLOB_HOST}/${path}` };
  },
  del: async () => {},
}));
let signedIn: string | null;
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: signedIn }) }));
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/server", () => ({ reportServerError: reported }));

let server: Server;
let respond: RequestListener;
let headers: IncomingHttpHeaders;
let siteId: string;
beforeAll(async () => {
  server = createServer((request, response) => {
    web.asked.push(`${request.headers.host?.split(":")[0]}${request.url}`);
    headers = request.headers;
    respond(request, response);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  web.port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});
beforeEach(async () => {
  signedIn = `user_${randomUUID()}`;
  siteId = await createSite(signedIn, samplePortfolio);
  web.names = { "photos.test": ["93.184.215.14"] };
  web.asked = [];
  stored.clear();
  reported.mockClear();
  const png = await picture();
  respond = (_request, response) => response.writeHead(200, { "Content-Type": "image/png" }).end(png);
});

const picture = () =>
  sharp({ create: { width: 60, height: 40, channels: 3, background: "#2f4fd8" } }).png().toBuffer();
const send = (address: string, signal?: AbortSignal) =>
  POST(new Request("http://localhost", { method: "POST", body: address, headers: { "Content-Type": ADDRESS_TYPE }, signal }), {
    params: Promise.resolve({ siteId }),
  });
const get = async (address: string): Promise<UploadAnswer> => uploadAnswer.parse(await (await send(address)).json());
const problem = (text: string) => ({ status: "problem", problem: text });
const entries = () => database().orm.public.Image.select("id").where({ siteId }).all();

async function expectNothingKept() {
  expect(stored.size).toBe(0);
  expect(await entries()).toEqual([]);
  expect(reported).not.toHaveBeenCalled();
}

describe("a good address", () => {
  test("its image is copied to our store, and the page never points at the other host", async () => {
    const answer = await get("https://photos.test/me.png?size=large");
    expect(answer).toMatchObject({ status: "uploaded", width: 60, height: 40 });
    if (answer.status !== "uploaded") throw new Error("Expected image upload to succeed");
    const { src } = answer;
    expect(isUpload(src)).toBe(true);
    expect(src).not.toContain("photos.test");
    expect(web.asked).toEqual(["photos.test/me.png?size=large"]);
    expect((await sharp([...stored.values()][0]).metadata()).format).toBe("webp");
    expect(await entries()).toHaveLength(1);
  });

  test("the other host learns nothing about the user", async () => {
    await get("https://photos.test/me.png");
    expect(Object.keys(headers).sort()).toEqual(["accept", "accept-encoding", "connection", "host", "user-agent"]);
    expect(JSON.stringify(headers)).not.toMatch(new RegExp(`${signedIn}|${siteId}`));
  });

  test("redirects are followed, a few times", async () => {
    web.names["cdn.test"] = ["2606:4700::1111"];
    const png = await picture();
    respond = ({ url }, response) => {
      if (url === "/a") response.writeHead(302, { Location: "/b" }).end();
      else if (url === "/b") response.writeHead(301, { Location: "http://cdn.test/c" }).end();
      else response.writeHead(200).end(png);
    };
    expect(await get("photos.test/a")).toMatchObject({ status: "uploaded" });
    expect(web.asked).toEqual(["photos.test/a", "photos.test/b", "cdn.test/c"]);
  });
});

describe("who may import", () => {
  test.each([["signed out", null, 401], ["someone else", "user_sam", 404]])("%s: nothing is asked", async (_who, user, status) => {
    signedIn = user;
    expect((await send("https://photos.test/me.png")).status).toBe(status);
    expect(web.asked).toEqual([]);
  });
});

describe("places our server must not reach", () => {
  test.each([
    "http://localhost/x.png",
    "https://127.0.0.1/x.png",
    "https://2130706433/x.png",
    "https://0x7f.1/x.png",
    "https://0177.0.0.1/x.png",
    "https://127.1/x.png",
    "https://①②⑦.0.0.1/x.png",
    "https://169.254.169.254/latest/meta-data/",
    "https://[::1]/x.png",
    "https://[::ffff:127.0.0.1]/x.png",
    "https://93.184.215.14/x.png",
    "https://photos.test:8443/x.png",
    "http://photos.test:22/x.png",
    "https://me:secret@photos.test/x.png",
    "https://photos.test@127.0.0.1/x.png",
    "file:///etc/passwd",
    "ftp://photos.test/x.png",
    "data:image/png;base64,iVBORw0KGgo=",
    "javascript:alert(1)",
    "blob:https://photos.test/1",
    "not an address",
    "",
    `https://photos.test/${"x".repeat(5000)}`,
  ])("%s", async (address) => {
    expect(imageAddress(address)).toBeNull();
    expect(await get(address)).toEqual(problem(imageProblems.address));
    expect(web.asked).toEqual([]);
    await expectNothingKept();
  });

  test.each([
    ["this machine", ["127.0.0.1"]],
    ["a private network", ["10.0.0.5"]],
    ["cloud settings", ["169.254.169.254"]],
    ["a private IPv6 network", ["fd00::1"]],
    ["IPv4 written as IPv6", ["::ffff:10.0.0.5"]],
    ["one public and one private", ["93.184.215.14", "127.0.0.1"]],
    ["nowhere", []],
  ])("a public name that leads to %s", async (_what, found) => {
    web.names["inside.test"] = found;
    expect(await get("https://inside.test/x.png")).toEqual(problem(imageProblems.address));
    expect(web.asked).toEqual([]);
    await expectNothingKept();
  });

  test.each([
    "https://inside.test/x.png",
    "http://169.254.169.254/latest/meta-data/",
    "https://[::1]/x.png",
    "//inside.test/x.png",
    "https://photos.test:8443/x.png",
    "file:///etc/passwd",
    "https://",
  ])("a redirect to %s", async (target) => {
    web.names["inside.test"] = ["192.168.1.1"];
    respond = (_request, response) => response.writeHead(302, { Location: target }).end();
    expect(await get("https://photos.test/a")).toEqual(problem(imageProblems.address));
    expect(web.asked).toEqual(["photos.test/a"]);
    await expectNothingKept();
  });

  test.each([
    ["8.8.8.8", true],
    ["172.15.0.1", true],
    ["172.16.0.1", false],
    ["172.31.255.255", false],
    ["100.64.0.1", false],
    ["192.168.0.1", false],
    ["198.18.0.1", false],
    ["0.0.0.0", false],
    ["224.0.0.1", false],
    ["255.255.255.255", false],
    ["2606:4700::1111", true],
    ["::", false],
    ["::1", false],
    ["fe80::1", false],
    ["fe80::1%eth0", false],
    ["ff02::1", false],
    ["64:ff9b::7f00:1", false],
    ["2002:7f00:1::", false],
    ["2001:0:1::", false],
    ["2001:db8::1", false],
    ["photos.test", false],
  ])("%s is public: %s", (address, expected) => expect(isPublicAddress(address)).toBe(expected));
});

describe("what comes back", () => {
  test.each([
    ["a web page", "text/html; charset=utf-8", "<!doctype html><p>A photo page</p>", imageProblems.page],
    ["a web page that says it's an image", "image/png", "<!doctype html><script>alert(1)</script>", imageProblems.type],
    ["an SVG", "image/svg+xml", `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>`, imageProblems.type],
    ["a GIF", "image/gif", "GIF89a\u0001\u0000", imageProblems.type],
    ["nothing", "image/png", "", imageProblems.type],
  ])("%s is refused", async (_what, type, body, expected) => {
    respond = (_request, response) => response.writeHead(200, { "Content-Type": type }).end(body);
    expect(await get("https://photos.test/x.png")).toEqual(problem(expected));
    await expectNothingKept();
  });

  test.each([401, 403, 404, 500, 206, 304])("status %i is refused", async (status) => {
    respond = (_request, response) => response.writeHead(status).end();
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.address));
    await expectNothingKept();
  });

  test("a file that says it is too large isn't downloaded", async () => {
    respond = (_request, response) => {
      response.writeHead(200, { "Content-Length": MAX_UPLOAD + 1 }).flushHeaders();
    };
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.size));
    await expectNothingKept();
  });

  test("a file without an end is cut off", async () => {
    let closed = () => {};
    const isClosed = new Promise<void>((done) => (closed = done));
    respond = (_request, response) => {
      response.on("close", closed).writeHead(200, { "Content-Type": "image/png" });
      const more = () => {
        while (!response.destroyed && response.write(Buffer.alloc(256 * 1024)));
        if (!response.destroyed) response.once("drain", more);
      };
      more();
    };
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.size));
    await isClosed;
    await expectNothingKept();
  });

  test("redirects in a circle end", async () => {
    respond = (_request, response) => response.writeHead(302, { Location: "/again" }).end();
    expect(await get("https://photos.test/again")).toEqual(problem(imageProblems.address));
    expect(web.asked).toHaveLength(4);
  });

  test("a connection that breaks off halfway is refused", async () => {
    respond = (_request, response) => {
      response.writeHead(200, { "Content-Length": 1000 }).write("x", () => response.destroy());
    };
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.address));
    await expectNothingKept();
  });

  test("a host that switches to another protocol is refused", async () => {
    respond = (_request, response) => {
      response.socket!.end("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: other\r\n\r\n");
    };
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.address));
    await expectNothingKept();
  });

  test("a host that never answers is given up on", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
      const stop = new AbortController();
      setTimeout(() => stop.abort(new DOMException("Too slow", "TimeoutError")), 200);
      return stop.signal;
    });
    respond = () => {};
    // Only the download's own limit counts here, as it is the shorter one.
    timeout.mockImplementationOnce(() => new AbortController().signal);
    expect(await get("https://photos.test/x.png")).toEqual(problem(imageProblems.address));
    timeout.mockRestore();
    await expectNothingKept();
  });

  test("leaving the editor stops the download, and isn't an error", async () => {
    const stop = new AbortController();
    respond = () => stop.abort();
    await send("https://photos.test/x.png", stop.signal);
    await expectNothingKept();
  });
});

test.each([
  ["example.com/a.jpg", "https://example.com/a.jpg"],
  ["  //example.com/a.jpg\n", "https://example.com/a.jpg"],
  ["http://example.com/a b.jpg#top", "https://example.com/a%20b.jpg"],
  ["https://example.com/a.jpg?w=1&token=x%2F", "https://example.com/a.jpg?w=1&token=x%2F"],
])("reads %s", (typed, address) => expect(imageAddress(typed)).toBe(address));

test("an address that is fine stays fine, also when encoding makes it longer", () => {
  const withSigns = (count: number) => imageAddress(`https://photos.test/${"界".repeat(count)}.png`);
  // Each sign becomes nine characters. The editor and the server both check, one after the other.
  const longest = withSigns(441);
  expect(longest).toHaveLength(3993);
  expect(imageAddress(longest!)).toBe(longest);
  expect(withSigns(442)).toBeNull();
});
