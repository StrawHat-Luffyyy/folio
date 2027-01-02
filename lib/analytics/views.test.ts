import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { STATS_DAYS } from "@/lib/billing/plan";
import { POST } from "@/app/s/view/route";
import { counterScript } from "@/lib/site/counter";
import { sourceName } from "./sources";
import { getViews } from "./stats";

const capture = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("./server", () => ({ getPostHogServer: () => ({ captureImmediate: capture }) }));

const site = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  capture.mockReset();
});

const browser = {
  host: "folio.test",
  origin: "https://folio.test",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36",
};
const send = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("https://folio.test/s/view", {
      method: "POST",
      headers: { ...browser, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("counting a view", () => {
  test("sends it without a person, an address or a browser", async () => {
    const response = await send({ site, source: " LinkedIn ", referrer: "www.linkedin.com" });
    expect(response.status).toBe(204);
    expect(capture).toHaveBeenCalledExactlyOnceWith({
      distinctId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      event: "site_viewed",
      properties: {
        site_id: site,
        utm_source: "linkedin",
        referrer: "www.linkedin.com",
        $process_person_profile: false,
      },
      disableGeoip: true,
    });
  });

  test.each([
    [{ site }, null, null],
    [{ site, source: null, referrer: "folio.test" }, null, null],
    [{ site, source: "<script>", referrer: "evil.test/path?x=1" }, null, null],
    [{ site, source: "x".repeat(41), referrer: 4 }, null, null],
    [{ site, source: ["a"], referrer: {} }, null, null],
    [{ site, source: "my.news-letter", referrer: "T.CO" }, "my.news-letter", "t.co"],
  ])("cleans %j", async (body, utm_source, referrer) => {
    await send(body);
    expect(capture).toHaveBeenCalledWith(
      expect.objectContaining({ properties: expect.objectContaining({ utm_source, referrer }) }),
    );
  });

  test.each<[string, unknown, Record<string, string>]>([
    ["another site", { site }, { origin: "https://evil.test" }],
    ["no origin", { site }, { origin: "" }],
    ["an opaque origin", { site }, { origin: "null" }],
    ["a bot", { site }, { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }],
    ["LinkedIn's preview", { site }, { "user-agent": "LinkedInBot/1.0" }],
    ["no browser", { site }, { "user-agent": "" }],
    ["no JSON", "site", {}],
    ["null", "null", {}],
    ["a bad id", { site: "1' OR 1=1" }, {}],
    ["too much", { site, referrer: "x".repeat(2000) }, {}],
  ])("doesn't count %s", async (_what, body, headers) => {
    expect((await send(body, headers)).status).toBe(204);
    expect(capture).not.toHaveBeenCalled();
  });

  test("stops reading a body that is too long", async () => {
    let read = 0;
    const cancel = vi.fn();
    const body = new ReadableStream({
      pull(controller) {
        read += 400;
        controller.enqueue(new Uint8Array(400).fill(32));
      },
      cancel,
    });
    const request = new Request("https://folio.test/s/view", { method: "POST", headers: browser, body, duplex: "half" } as RequestInit);
    expect((await POST(request)).status).toBe(204);
    expect(capture).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledOnce();
    expect(read).toBeLessThan(3000);
  });

  test("measures bytes, not letters", async () => {
    await send({ site, more: "é".repeat(600) });
    expect(capture).not.toHaveBeenCalled();
  });

  test("PostHog failing doesn't reach the visitor", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    capture.mockRejectedValue(new Error("down"));
    expect((await send({ site })).status).toBe(204);
  });
});

test.each([
  ["linkedin", null, "LinkedIn"],
  ["linkedin", "github.com", "LinkedIn"],
  ["resume", null, "Resume"],
  ["newsletter", "t.co", "newsletter"],
  [null, "lnkd.in", "LinkedIn"],
  [null, "www.linkedin.com", "LinkedIn"],
  [null, "l.instagram.com", "Instagram"],
  [null, "www.google.co.uk", "Google"],
  [null, "mail.google.com", "Gmail"],
  [null, "google.evil.test", "google.evil.test"],
  [null, "notlinkedin.com", "notlinkedin.com"],
  [null, "www.example.com", "example.com"],
  [null, null, "Direct"],
])("tag %s from %s is %s", (tag, host, name) => {
  expect(sourceName(tag, host)).toBe(name);
});

describe("the counter", () => {
  function run(document: object) {
    const sendBeacon = vi.fn();
    const location = { search: "?a=1&utm_source=linkedin" };
    runInNewContext(counterScript(site), { navigator: { sendBeacon }, document, location, URLSearchParams });
    return sendBeacon;
  }

  test("reports the tag and only the host of the page before", () => {
    const beacon = run({ referrer: "https://www.linkedin.com/in/someone?secret=1" });
    expect(beacon).toHaveBeenCalledOnce();
    const [path, body] = beacon.mock.calls[0];
    expect(path).toBe("/s/view");
    expect(JSON.parse(body)).toEqual({ site, source: "linkedin", referrer: "www.linkedin.com" });
  });

  test("waits until a page that was loaded ahead is shown", () => {
    let show = () => {};
    const addEventListener = (_name: string, listener: () => void) => void (show = listener);
    const beacon = run({ referrer: "", prerendering: true, addEventListener });
    expect(beacon).not.toHaveBeenCalled();
    show();
    expect(beacon).toHaveBeenCalledOnce();
  });
});

describe("stats", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("POSTHOG_VIEWS_API_KEY", "key");
    vi.stubGlobal("fetch", fetchMock.mockReset());
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const answer = (results: unknown) => fetchMock.mockResolvedValue(Response.json({ results }));

  test("adds up each site's sources, the biggest first", async () => {
    answer([
      [site, "", "", 2],
      [site, "linkedin", "", 3],
      [site, "", "lnkd.in", 4],
      [other, "github", "github.com", 1],
    ]);
    expect(await getViews([other, site], 7)).toEqual({
      [site]: { total: 9, sources: [{ name: "LinkedIn", views: 7 }, { name: "Direct", views: 2 }] },
      [other]: { total: 1, sources: [{ name: "GitHub", views: 1 }] },
    });
    const { variables } = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(variables).toEqual({ site_ids: `${site},${other}`, views_environment: "dev", views_days: 7 });
  });

  test.each([["free", 7], ["pro", 3650]] as const)("the %s plan goes back %d days", async (plan, days) => {
    answer([]);
    await getViews([site], STATS_DAYS[plan]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).variables.views_days).toBe(days);
  });

  test("no sites or no key asks nothing", async () => {
    expect(await getViews([], 7)).toEqual({});
    vi.stubEnv("POSTHOG_VIEWS_API_KEY", "");
    expect(await getViews([site], 7)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("is null when PostHog fails, is too slow or answers something else", async () => {
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 429 }));
    expect(await getViews([site], 7)).toBeNull();
    fetchMock.mockRejectedValueOnce(new DOMException("slow", "TimeoutError"));
    expect(await getViews([site], 7)).toBeNull();
    answer("nothing");
    expect(await getViews([site], 7)).toBeNull();
  });

  test.each<[string, unknown]>([
    ["no row", 1],
    ["too short", [site, "", ""]],
    ["too long", [site, "", "", 1, 1]],
    ["no site", [null, "", "", 1]],
    ["a tag that is no text", [site, 4, "", 1]],
    ["a host that is no text", [site, "", {}, 1]],
    ["a count in words", [site, "", "", "oops"]],
    ["a negative count", [site, "", "", -1]],
    ["half a view", [site, "", "", 0.5]],
  ])("is null for a row with %s", async (_what, row) => {
    answer([[site, "", "", 2], row]);
    expect(await getViews([site], 7)).toBeNull();
  });

  test("is null when PostHog left some out, rather than too low", async () => {
    const rows = (count: number) => Array.from({ length: count }, (_, i) => [site, `tag${i}`, "", 1]);
    answer(rows(9_999));
    expect(await getViews([site], 7)).toMatchObject({ [site]: { total: 9_999 } });
    answer(rows(10_000));
    expect(await getViews([site, other], 7)).toBeNull();
    fetchMock.mockResolvedValue(Response.json({ results: rows(1), hasMore: true }));
    expect(await getViews([site], 7)).toBeNull();
  });
});
