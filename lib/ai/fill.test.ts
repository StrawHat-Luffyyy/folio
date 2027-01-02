import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Build, BuildEvent } from "@/lib/site/build";
import { classNames } from "@/lib/site/clean";
import { renderPage } from "@/lib/site/render";
import { createBuild, getSite } from "@/lib/site/store";
import { templates } from "@/lib/site/templates";
import { templateIds, type TemplateId } from "@/lib/site/templates/list";
import { wordsIn } from "@/lib/site/words";
import { ai, refusal, type Answer } from "@/test/ai";
import { runBuild } from "./build";
import { rests } from "./generate";

vi.mock("@/lib/ai/models", async () => (await import("@/test/ai")).models);
vi.mock("posthog-node", async () => (await import("@/test/ai")).posthog);

const prompt = "I'm Jonas Lindqvist, a potter in Malmö. Write to jonas@lindqvist.se";
let maya: string;
beforeEach(() => {
  ai.reset();
  rests.clear();
  maya = `user_${randomUUID()}`;
});

const plan = (template: TemplateId, names = templates[template].site.sections.map(({ name }) => name)) =>
  JSON.stringify({ audience: "People who buy pots.", title: "Jonas Lindqvist, potter", description: "Pots.", names });
type Write = (old: string, number: number) => string | { words: string; link: string };
const section = (template: TemplateId, index: number, write: Write) =>
  JSON.stringify({
    texts: wordsIn(templates[template].site.sections[index].html).map(({ words: old }, i) => {
      const written = write(old, i + 1);
      return { number: i + 1, ...(typeof written === "string" ? { words: written, link: "" } : written) };
    }),
  });
const pots: Write = (old, number) => {
  const letter = "abcdefghijklmnopqrstuvwxyz"[number];
  return old.includes("*") ? `Pots *${letter}*` : `Pots ${letter}`;
};
const whole = (template: TemplateId, write = pots) => templates[template].site.sections.map((_, i) => section(template, i, write));

const load = async (siteId: string) => (await getSite(maya, siteId))!;
async function run(siteId: string, ...answers: Answer[]): Promise<BuildEvent[]> {
  ai.answer(...answers);
  const saved = await load(siteId);
  const events: BuildEvent[] = [];
  const build = saved.build as Build;
  for await (const event of runBuild({ userId: maya, siteId, plan: "free", saved: { ...saved, build }, signal: new AbortController().signal })) events.push(event);
  return events;
}
const start = (template: TemplateId, words = prompt) => createBuild(maya, words, undefined, template);

describe.each(templateIds)("%s", (template) => {
  const design = templates[template];

  test("keeps the design and leaves nothing of the sample", async () => {
    const siteId = await start(template);
    const events = await run(siteId, plan(template), ...whole(template));
    expect(events.map(({ type }) => type)).toEqual([...Array(design.site.sections.length + 1).fill("saved"), "done"]);
    const { site } = await load(siteId);
    expect(site.theme).toEqual(design.site.theme);
    expect(site.info.title).toBe("Jonas Lindqvist, potter");
    const fixed = (html: string) => classNames(html).filter((name) => !/(^|:)text-\[/.test(name));
    site.sections.forEach(({ html }, i) => expect(fixed(html)).toEqual(fixed(design.site.sections[i].html)));
    const page = (await renderPage(site)).replace(/<style>[^]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
    for (const fact of [...design.facts, "example.com"]) expect(page).not.toMatch(new RegExp(`\\b${fact}\\b`, "i"));
    expect(await renderPage(site)).not.toContain("example.com");
  });
});

test("counts as one request, and says which template it was without any words", async () => {
  const siteId = await start("links");
  await run(siteId, plan("links"), ...whole("links"));
  expect(ai.sent("site_generated")).toMatchObject([{ properties: { start: "template", template: "links", used_fallback: false } }]);
  expect(new Set(ai.tiers)).toEqual(new Set(["fast"]));
  expect(ai.everythingSent).not.toMatch(/Jonas|Pots/);
});

test("carries on with the section that failed", async () => {
  const siteId = await start("links");
  const sections = whole("links");
  const first = await run(siteId, plan("links"), sections[0], refusal(400));
  expect(first.at(-1)?.type).toBe("failed");
  expect((await load(siteId)).site.sections).toHaveLength(1);
  const second = await run(siteId, ...sections.slice(1));
  expect(second.map(({ type }) => type)).toEqual(["resumed", "saved", "saved", "saved", "saved", "done"]);
  expect((await load(siteId)).site.sections).toHaveLength(5);
});

test("asks again when something of the sample is left, and hides what still is", async () => {
  const siteId = await start("links");
  const [intro, , ...rest] = whole("links");
  const bad = section("links", 1, (old) => (old.startsWith("The long") ? "My trip to Skye" : "News"));
  await run(siteId, plan("links"), intro, bad, bad, ...rest);
  expect(ai.calls[3]).toContain("still has");
  const { html } = (await load(siteId)).site.sections[1];
  expect(html).not.toContain("Skye");
  expect(html).toMatch(/<h2[^>]* hidden="">\[Your text\]/);
});

test("a fact of the sample that is true here too can stay", async () => {
  const siteId = await start("links", "Ida, who walks on Skye");
  const [intro, , ...rest] = whole("links");
  await run(siteId, plan("links"), intro, section("links", 1, () => "Walks on Skye"), ...rest);
  expect(ai.left).toBe(0);
  expect((await load(siteId)).site.sections[1].html).toContain("Walks on Skye");
});

test("links only to addresses that were given", async () => {
  const siteId = await start("links");
  const answers = whole("links");
  const contact = (address: string) => section("links", 4, (old) => (old.includes("@") ? { words: "Write", link: address } : "Up"));
  await run(siteId, plan("links"), ...answers.slice(0, 4), contact("mailto:someone@else.com"), contact("mailto:jonas@lindqvist.se"));
  expect(ai.left).toBe(0);
  expect((await load(siteId)).site.sections[4].html).toContain('href="mailto:jonas@lindqvist.se"');
});

/** What the contact link becomes when the AI answers with this one twice. */
async function contactLink(words: string, link: string) {
  const siteId = await start("links", words);
  const answers = whole("links");
  answers[4] = section("links", 4, (old) => (old.includes("@") ? { words: "Write", link } : "Up"));
  await run(siteId, plan("links"), ...answers, answers[4]);
  return wordsIn((await load(siteId)).site.sections[4].html)[0].link;
}

test.each([
  ["My shop is https://myshop.test/", "https://myshop.test", "https://myshop.test/"],
  ["I'm on github.com/alice", "https://www.github.com/alice/", "https://www.github.com/alice/"],
  ["My shop is shop.test:444.", "https://shop.test:444", "https://shop.test:444/"],
  ["GitHub: mayaok", "https://github.com/mayaok", "https://github.com/mayaok"],
  ["I'm mayaok on LinkedIn", "https://linkedin.com/in/mayaok", "https://linkedin.com/in/mayaok"],
  ["Write to alex%work@myshop.test", "mailto:alex%work@myshop.test", "mailto:alex%25work@myshop.test"],
  ["Write to hello@myshop.test.", "mailto:hello@myshop.test?subject=Hi%20you&bcc=other@else.test", "mailto:hello@myshop.test?subject=Hi%20you"],
])("for %j the link %s is kept", async (words, link, kept) => {
  expect(await contactLink(words, link)).toBe(kept);
});

test.each([
  ["My shop is https://myshop.test/", "https://shop.test/"],
  ["My shop is https://shop.test/", "https://shop.test:444/"],
  ["My shop is https://shop.test:444/", "https://shop.test/"],
  ["My shop is https://shop.test/", "https://bank.test@shop.test/"],
  ["GitHub: mayaok", "https://github.com:444/mayaok"],
  ["I'm on github.com/alice", "https://github.com/stranger"],
  ["I'm on github.com/alice, no stranger to code", "https://github.com/stranger"],
  ["GitHub: alice, Instagram: stranger", "https://github.com/stranger"],
  ["GitHub: mayaok", "https://github.evil.test/mayaok"],
  ["Write to hello@myshop.test", "mailto:o@myshop.test"],
  ["Write to hello@myshop.test", "mailto:hello@myshop.test,other@else.test"],
])("for %j the link %s is refused", async (words, link) => {
  expect(await contactLink(words, link)).toBeNull();
});

test("finds addresses as people write them, and no names of software", async () => {
  const words = "I use Node.js, ASP.NET and socket.io at Booking.com. See jonas.design, (https://jonas.test/a(b)). Mail me.too@pots.com";
  const siteId = await start("links", words);
  const answers = whole("links");
  answers[2] = JSON.stringify({ texts: [1, 2, 3, 4, 5].map((number) => ({ number, words: "", link: "" })) });
  await run(siteId, plan("links"), ...answers);
  const links = wordsIn((await load(siteId)).site.sections[2].html).flatMap(({ link }) => link ?? []);
  expect(links).toEqual(["https://jonas.design/", "https://jonas.test/a(b)"]);
});

test("the title can't bring the sample back, also not as the main heading", async () => {
  const siteId = await start("portfolio");
  const bad = { ...JSON.parse(plan("portfolio")), title: "Elena Voss", description: "Architectural photography from Copenhagen" };
  const [, ...rest] = whole("portfolio");
  const nameless = section("portfolio", 0, (old) => (old.startsWith("Elena") ? "" : "Pots"));
  await run(siteId, JSON.stringify(bad), nameless, nameless, ...rest);
  const { site } = await load(siteId);
  expect(site.info).toMatchObject({ title: "[Your name]", description: "" });
  expect(JSON.stringify(site)).not.toMatch(/Elena|Copenhagen/);
});

test("a price of the sample can't stay in other words", async () => {
  const siteId = await start("landing");
  const answers = whole("landing");
  const bad = section("landing", 4, (_old, number) => (number === 2 ? "Two pots for £24" : "Pots"));
  await run(siteId, plan("landing"), ...answers.slice(0, 4), bad, bad, ...answers.slice(5));
  expect(ai.calls[6]).toContain("£24");
  expect((await load(siteId)).site.sections[4].html).not.toContain("£24");
});

test("a fold with text in it is asked for its title", async () => {
  const siteId = await start("links");
  const answers = whole("links");
  const bad = section("links", 2, (_old, number) => (number === 1 ? "" : "I teach on Sundays"));
  await run(siteId, plan("links"), ...answers.slice(0, 2), bad, bad, ...answers.slice(3));
  expect(ai.calls[4]).toContain("title of a fold");
  expect((await load(siteId)).site.sections[2].html).toMatch(/<summary(?![^>]* hidden)[^>]*>.*\[Your text\]/);
});

test("every web address that was given is on a link page, whatever the AI leaves out", async () => {
  const given = ["https://instagram.com/jonas", "https://shop.test/pots", "https://youtube.com/@jonas", "https://maps.test/x"];
  const siteId = await start("links", `Jonas. ${given[0]}, ${given[1]}. Also (${given[2]}) and ${given[3]}, again ${given[0]}. Mail j@pots.test/`);
  const answers = whole("links");
  answers[2] = JSON.stringify({ texts: [1, 2, 3, 4, 5, 6, 7].map((number) => ({ number, words: number === 3 ? "Instagram" : "", link: "" })) });
  await run(siteId, plan("links"), ...answers);
  expect(ai.left).toBe(0);
  const { site } = await load(siteId);
  const links = wordsIn(site.sections[2].html).filter(({ link }) => link);
  expect(links.map(({ link }) => link)).toEqual(given);
  expect(links.map(({ words }) => words)).toEqual(["Instagram", "shop.test/pots", "youtube.com/@jonas", "maps.test/x"]);
});

test("says where a link leads, and what a name that comes back became", async () => {
  const siteId = await start("landing");
  const answers = whole("landing");
  answers[0] = section("landing", 0, (old) => (old === "daybreak." ? "Lera" : "Pots"));
  await run(siteId, plan("landing", ["Menu", "Intro", "Facts", "Pots", "Set", "Footer"]), ...answers);
  expect(ai.calls[1]).toMatch(/link to the section Set, up to/);
  expect(ai.calls[6]).toMatch(/daybreak\.\\+", which is now \\+"Lera/);
});

test("sections get their new names, and the menu follows", async () => {
  const siteId = await start("portfolio");
  await run(siteId, plan("portfolio", ["Start", "Pots", "About", "Contact"]), ...whole("portfolio"));
  const { site } = await load(siteId);
  expect(site.sections.map(({ id }) => id)).toEqual(["start", "pots", "about", "contact"]);
  expect(site.sections[0].html).toContain('href="#pots"');
  expect(site.sections[3].html).toContain('href="#start"');
});

test("a section with nothing to say is hidden, with the links to it", async () => {
  const siteId = await start("landing");
  const answers = whole("landing");
  answers[4] = section("landing", 4, () => "");
  await run(siteId, plan("landing"), ...answers);
  const { site } = await load(siteId);
  expect(site.sections[4]).toMatchObject({ hidden: true });
  expect(site.sections[4].html).not.toMatch(/ hidden=|£24/);
  expect(site.sections[0].html).toMatch(/href="#bundle"[^>]*hidden=""/);
});

test("the main heading never goes missing, and a long name gets smaller type", async () => {
  const siteId = await start("portfolio");
  const [, ...rest] = whole("portfolio");
  const nameless = section("portfolio", 0, (old) => (old.startsWith("Elena") ? "" : "Pots"));
  await run(siteId, plan("portfolio"), nameless, nameless, ...rest);
  const { html } = (await load(siteId)).site.sections[0];
  expect(html).toMatch(/<h1[^>]*>Jonas Lindqvist, potter/);
  const size = Number(html.match(/<h1[^>]* text-\[([\d.]+)vw\]/)![1]);
  expect(size).toBeLessThan(18);
});
