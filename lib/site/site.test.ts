import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  checkSize,
  createSite,
  deleteSection,
  insertSection,
  moveSection,
  replaceSection,
  restoreSite,
  setPageInfo,
  setSectionHidden,
  setTheme,
  updateElement,
} from "./change";
import { classNames, elementIds } from "./clean";
import { renderCanvas, renderPage } from "./render";
import { sample, samplePortfolio } from "./sample";
import { allFonts, corners, pairings, readableOn, type PairingId } from "./theme";
import type { Site } from "./types";

const { site } = createSite({
  sections: [
    { name: "Intro", html: "<h1>Maya</h1><p>Hello</p>" },
    { name: "Work", html: "<ul><li>One</li><li>Two</li></ul>" },
    { name: "Contact", html: "<p>Write to me</p>" },
  ],
});
const ids = (s: Site) => s.sections.map((section) => section.id);
const idOf = (s: Site, text: string) =>
  s.sections.map(({ html }) => html.match(new RegExp(`data-id="(\\w+)"[^>]*>${text}`))?.[1]).find(Boolean)!;

describe("changing a site", () => {
  test("never touches the site it was given", () => {
    const before = structuredClone(site);
    setTheme(site, { mode: "dark", colors: { accent: "#ff0000" } });
    setPageInfo(site, { title: "New" });
    insertSection(site, { name: "More", html: "<p>x</p>" }, 0);
    replaceSection(site, "work", { html: "<p>x</p>" });
    moveSection(site, "work", 0);
    setSectionHidden(site, "work", true);
    updateElement(site, idOf(site, "Hello"), "<p>Bye</p>");
    deleteSection(site, "work");
    expect(site).toEqual(before);
  });

  test("inserts, moves and deletes sections in order", () => {
    const more = insertSection(site, { name: "Sobre mí", html: "<p>x</p>" }, 1).site;
    expect(ids(more)).toEqual(["intro", "sobre-mi", "work", "contact"]);
    expect(ids(moveSection(site, "intro", 2).site)).toEqual(["work", "contact", "intro"]);
    expect(ids(moveSection(site, "contact", 0).site)).toEqual(["contact", "intro", "work"]);
    expect(ids(moveSection(site, "intro", 99).site)).toEqual(["work", "contact", "intro"]);
    expect(ids(deleteSection(site, "work").site)).toEqual(["intro", "contact"]);
  });

  test("a copy of a section gets ids of its own", () => {
    const [intro] = site.sections;
    const copy = insertSection(site, intro, 1).site;
    expect(ids(copy)).toEqual(["intro", "intro-2", "work", "contact"]);
    expect(copy.sections[0]).toEqual(intro);
    const all = copy.sections.flatMap((section) => elementIds(section.html));
    expect(new Set(all).size).toBe(all.length);
  });

  test("replacing a section keeps its id, and the ids of elements that stay", () => {
    const html = site.sections[1].html.replace("Two", "Second");
    const next = replaceSection(site, "work", { name: "Projects", html }).site;
    expect(next.sections[1]).toEqual({ id: "work", name: "Projects", hidden: false, html });
  });

  test("updating an element changes only that element", () => {
    const id = idOf(site, "Two");
    const next = updateElement(site, id, `<li class="font-bold">Three <b>new</b></li>`).site;
    const before = site.sections[1].html;
    expect(next.sections[1].html).toMatch(
      new RegExp(`<li data-id="${id}" class="font-bold">Three <b data-id="\\w+">new</b></li></ul>$`),
    );
    expect(next.sections[1].html.split("<li")[1]).toBe(before.split("<li")[1]);
    expect([next.sections[0], next.sections[2]]).toEqual([site.sections[0], site.sections[2]]);
  });

  test("an updated element can't take another element's id", () => {
    const [one, two] = [idOf(site, "One"), idOf(site, "Two")];
    const next = updateElement(site, one, `<li data-id="${two}">X <i data-id="${two}">y</i></li>`).site;
    const all = elementIds(next.sections[1].html);
    expect(new Set(all).size).toBe(all.length);
    expect(idOf(next, "X")).toBe(one);
    expect(idOf(next, "Two")).toBe(two);
  });

  test("an update can't push hidden text out into the open", () => {
    const html = `<p hidden><span>x</span>KEEP</p>`;
    const secret = createSite({ sections: [{ name: "A", html }] }).site;
    const span = idOf(secret, "x");
    // A browser ends a paragraph where a div starts, so the rest would no longer be hidden.
    expect(() => updateElement(secret, span, "<div>R</div>")).toThrow(/can't go there/);
    expect(updateElement(secret, span, "<b>R</b>").site.sections[0].html).toMatch(/>R<\/b>KEEP<\/p>$/);
  });

  test("table cells can be updated", () => {
    const table = createSite({
      sections: [{ name: "Hours", html: "<table><tr><td>Mon</td><td>9</td></tr></table>" }],
    }).site;
    const next = updateElement(table, idOf(table, "9"), "<td>10</td>").site;
    expect(next.sections[0].html).toMatch(/>Mon<\/td><td data-id="\w+">10<\/td>/);
  });

  test.each([
    ["unknown section", () => deleteSection(site, "nope")],
    ["unknown element", () => updateElement(site, "nope1", "<p>x</p>")],
    ["two elements for one", () => updateElement(site, idOf(site, "Hello"), "<p>a</p><p>b</p>")],
    ["text for an element", () => updateElement(site, idOf(site, "Hello"), "just text")],
    ["nothing safe left", () => updateElement(site, idOf(site, "Hello"), "<script>x</script>")],
    ["CSS in a color", () => setTheme(site, { colors: { ink: "red;}body{display:none" } })],
    ["short color", () => setTheme(site, { colors: { ink: "#fff" } })],
    ["unknown fonts", () => setTheme(site, { fonts: "toString" as PairingId })],
    ["unknown corners", () => setTheme(site, { corners: "constructor" as never })],
    ["empty title", () => setPageInfo(site, { title: "  " })],
    ["title that isn't text", () => setPageInfo(site, { title: {} as never })],
    ["long description", () => setPageInfo(site, { description: "x".repeat(301) })],
    ["half a position", () => moveSection(site, "work", 0.5)],
    ["position before the start", () => insertSection(site, { name: "A", html: "" }, -1)],
    ["hidden that isn't yes or no", () => setSectionHidden(site, "work", "yes" as never)],
  ])("refuses: %s", (_name, change) => {
    expect(change).toThrow(expect.objectContaining({ name: "SiteError" }));
  });

  test("stops at 40 sections", () => {
    const sections = Array.from({ length: 41 }, () => ({ name: "A", html: "" }));
    expect(() => createSite({ sections })).toThrow(/up to 40/);
  });
});

test.each(["theme.css", "preflight.css"])("our copy of Tailwind's %s is current", (file) => {
  const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  expect(
    read(`lib/site/tailwind/${file}`) === read(`node_modules/tailwindcss/${file}`),
    `Tailwind was updated. Copy node_modules/tailwindcss/${file} to lib/site/tailwind/.`,
  ).toBe(true);
});

describe("turning a site into a page", () => {
  const cssOf = (page: string) => page.match(/<style>([\s\S]*)<\/style>/)![1];

  test("every class in the sample has CSS, and the filter removes none of it", async () => {
    const css = cssOf(await renderPage(samplePortfolio));
    const names = new Set(samplePortfolio.sections.flatMap((section) => classNames(section.html)));
    expect(names.size).toBeGreaterThan(50);
    for (const name of names) {
      const selector = `.${name.replace(/[^\w-]/g, "\\$&")}`;
      expect(css.includes(selector), name).toBe(true);
    }
    expect(sample.removed).toEqual([]);
  });

  test("only theme colors exist as classes", async () => {
    const html = `<p class="bg-red-500 bg-page text-soft bg-transparent">x</p>`;
    const css = cssOf(await renderPage(createSite({ sections: [{ name: "A", html }] }).site));
    expect(css).not.toContain("red-500");
    for (const name of ["bg-page", "text-soft", "bg-transparent"]) expect(css).toContain(`.${name}`);
  });

  test("one page's classes don't end up in the next one's CSS", async () => {
    await renderPage(samplePortfolio);
    expect(cssOf(await renderPage(site))).not.toContain(".aspect-");
  });

  test("dark mode swaps paper and ink", async () => {
    const colors = { paper: "#fafafa", ink: "#101010", accent: "#ffcc00" };
    const light = cssOf(await renderPage(setTheme(site, { colors }).site));
    const dark = cssOf(await renderPage(setTheme(site, { colors, mode: "dark" }).site));
    expect(light).toContain("--color-page: #fafafa");
    expect(dark).toContain("--color-page: #101010");
    expect(dark).toContain("color-scheme: dark");
    expect([readableOn("#ffcc00"), readableOn("#2f4fd8")]).toEqual(["#000000", "#ffffff"]);
  });

  test.each(Object.keys(pairings) as PairingId[])("fonts and corners: %s", async (fonts) => {
    const page = await renderPage(setTheme(site, { fonts, corners: "round" }).site);
    expect(page).toContain(`--font-heading: "${allFonts.find(({ file }) => file === pairings[fonts].heading)!.family}"`);
    expect(page).toContain(`--radius-theme: ${corners.round}`);
  });

  test("hidden sections and elements aren't in the source", async () => {
    let hidden = setSectionHidden(site, "work", true).site;
    hidden = updateElement(hidden, idOf(site, "Hello"), "<p hidden>Hello</p>").site;
    const page = await renderPage(hidden);
    expect(page).not.toMatch(/One|Two|Hello/);
    expect(page).toContain("Maya");
  });

  test("the title and description can't add HTML", async () => {
    const text = `</title><script>alert(1)</script>" onload="x`;
    const page = await renderPage(setPageInfo(site, { title: text, description: text }).site);
    expect(page).not.toContain("<script");
    expect(page).toContain("&lt;/title&gt;&lt;script&gt;");
    expect(page).not.toContain(`" onload`);
  });

  test("the policy allows this exact stylesheet and no scripts", async () => {
    const page = await renderPage(samplePortfolio);
    const hash = createHash("sha256").update(cssOf(page)).digest("base64");
    expect(page).toContain(`style-src 'sha256-${hash}'`);
    expect(page).toContain("default-src 'none'");
    expect(page).not.toContain("script-src");
    expect(page).not.toContain("\r");
  });
});

describe("the size of a page", () => {
  const big = (length: number) =>
    createSite({ sections: ["One", "Two", "Three"].map((name) => ({ name, html: `<p>${"a".repeat(length)}</p>` })) }).site;

  test("a page that's too big is refused, whether it's edited or brought back", () => {
    const fits = big(49_000);
    expect(restoreSite(fits).site).toEqual(fits);
    for (const check of [checkSize, restoreSite]) expect(() => check(big(51_000))).toThrow("too big");
  });
});

test("the editor's CSS covers sections that only Undo can bring back", async () => {
  const before = insertSection(site, { name: "Gone", html: '<p class="mt-[123px]">x</p>' }).site;
  const after = deleteSection(before, "gone").site;
  expect(await renderCanvas(after)).not.toContain("123px");
  const page = await renderCanvas(after, [before]);
  expect(page).toContain("123px");
  expect(page).not.toContain('<section id="gone">');
});
