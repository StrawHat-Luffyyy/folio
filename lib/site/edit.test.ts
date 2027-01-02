import { describe, expect, test } from "vitest";
import { createSite, restoreSite, setSectionHidden, setTheme } from "./change";
import { hiddenElements, isSafeClass } from "./clean";
import {
  duplicateSection,
  linkFromText,
  nextPosition,
  setAlign,
  setContent,
  setElementHidden,
  setLink,
  stepSection,
  textFromLink,
  toggleStyle,
} from "./edit";
import { textClasses } from "./text";
import { renderCanvas, renderPage } from "./render";
import { samplePortfolio } from "./sample";
import { accents, allFonts, corners, pairings, themeValues, type PairingId } from "./theme";
import type { Site, Theme } from "./types";

const { site } = createSite({
  sections: [
    { name: "Intro", html: `<h1 class="md:font-medium">Maya</h1><p>Hello <b>you</b></p>` },
    { name: "Work", html: `<a href="https://example.com/">See it</a>` },
    { name: "Contact", html: `<img src="/samples/cup.webp" alt="A cup">` },
  ],
});
const idOf = (tag: string) =>
  site.sections.map(({ html }) => html.match(new RegExp(`<${tag} data-id="(\\w+)"`))?.[1]).find(Boolean)!;
const ids = (s: Site) => s.sections.map(({ id }) => id);
const plain = (s: Site, at = 0) => s.sections[at].html.replace(/ data-id="\w+"/g, "");

describe("toolbar", () => {
  test("bold goes on top of the design's classes and comes off again", () => {
    const bold = toggleStyle(site, idOf("h1"), "bold", false).site;
    expect(plain(bold)).toContain(`<h1 class="md:font-medium font-bold!">`);
    expect(toggleStyle(bold, idOf("h1"), "bold", true).site).toEqual(site);
  });

  test("text that is already bold becomes normal, and back", () => {
    const normal = toggleStyle(site, idOf("p"), "bold", true).site;
    expect(plain(normal)).toContain(`<p class="font-normal!">`);
    expect(toggleStyle(normal, idOf("p"), "bold", false).site).toEqual(site);
  });

  test("only the last alignment stays", () => {
    const centered = setAlign(site, idOf("h1"), "center").site;
    expect(plain(setAlign(centered, idOf("h1"), "right").site)).toContain(
      `<h1 class="md:font-medium text-right!">`,
    );
  });

  test("text, links and hiding change one thing", () => {
    expect(plain(setContent(site, idOf("p"), "Hi<br><b>all</b>").site)).toMatch(/<p>Hi<br><b>all<\/b><\/p>$/);
    expect(plain(setLink(site, idOf("a"), "#work").site, 1)).toBe(`<a href="#work">See it</a>`);
    const hidden = setElementHidden(site, idOf("p"), true).site;
    expect(hiddenElements(hidden.sections[0].html)).toEqual([{ id: idOf("p"), label: "Hello you" }]);
    expect(setElementHidden(hidden, idOf("p"), false).site).toEqual(site);
  });

  test("typed text can't get past the filter", () => {
    const { site: next } = setContent(site, idOf("p"), `<img src=x onerror=alert(1)><script>x</script>ok`);
    expect(plain(next)).toMatch(/<p>ok<\/p>$/);
    expect(() => setContent(site, "nope1", "x")).toThrow(/no longer on the page/);
  });

  test("a hidden image is listed by its description", () => {
    const hidden = setElementHidden(site, idOf("img"), true).site;
    expect(hiddenElements(hidden.sections[2].html)).toEqual([{ id: idOf("img"), label: "A cup" }]);
  });
});

describe("sections", () => {
  const partly = setSectionHidden(site, "work", true).site;

  test("a copy lands after the original and is as hidden as it was", () => {
    const { sections } = duplicateSection(partly, "work").site;
    expect(sections.map(({ name }) => name)).toEqual(["Intro", "Work", "Work copy", "Contact"]);
    expect(sections[2]).toMatchObject({ id: "work-copy", hidden: true });
    const long = createSite({ sections: [{ name: "x".repeat(60), html: "" }] }).site;
    expect(duplicateSection(long, long.sections[0].id).site.sections[1].name).toHaveLength(60);
  });

  test("a copied switch works on its own", () => {
    const html = `<details name="photos" open><summary>1</summary></details><details name="photos"><summary>2</summary></details>`;
    let { site: page } = createSite({ sections: [{ name: "Photos", html }] });
    page = duplicateSection(page, "photos").site;
    page = duplicateSection(page, "photos-copy").site;
    expect(page.sections.map((section) => section.html.match(/name="[^"]*"/g))).toEqual(
      ["photos", "photos-2", "photos-3"].map((name) => [`name="${name}"`, `name="${name}"`]),
    );
  });

  test("a copy keeps groups of folds apart, and ones without a name too", () => {
    const html = ["gallery-1", "gallery-1", "gallery-2", "", ""].map((name) => `<details name="${name}"><summary>1</summary></details>`).join("");
    const { site: page } = createSite({ sections: [{ name: "Photos", html }] });
    const [a, b, c, ...rest] = duplicateSection(page, "photos").site.sections[1].html.matchAll(/<details[^>]*?(?: name="([^"]*)")?>/g);
    expect(a[1]).toBe(b[1]);
    expect(new Set([a[1], c[1], "gallery-1", "gallery-2"]).size).toBe(4);
    expect(rest.map(([, name]) => name || "")).toEqual(["", ""]);
  });

  test("moving can pass over hidden sections", () => {
    expect(ids(stepSection(partly, "intro", 1).site)).toEqual(["work", "intro", "contact"]);
    expect(ids(stepSection(partly, "intro", 1, true).site)).toEqual(["work", "contact", "intro"]);
    expect(nextPosition(partly, "intro", -1)).toBeNull();
    expect(stepSection(partly, "contact", 1).site).toBe(partly);
  });
});

describe("restoring an earlier version", () => {
  test("gives back exactly what was there", () => {
    const earlier = setSectionHidden(setTheme(samplePortfolio, { mode: "dark" }).site, "work", true).site;
    expect(restoreSite(earlier)).toEqual({ site: earlier, removed: [] });
  });

  test.each([
    ["nothing", null],
    ["no sections", { ...site, sections: undefined }],
    ["an empty section", { ...site, sections: [null] }],
    ["two sections with one id", { ...site, sections: [site.sections[0], site.sections[0]] }],
    ["an id with HTML in it", { ...site, sections: [{ ...site.sections[0], id: `a"><script>` }] }],
    ["hidden that isn't yes or no", { ...site, sections: [{ ...site.sections[0], hidden: "no" }] }],
    ["too many sections", { ...site, sections: Array.from({ length: 41 }, (_, n) => ({ ...site.sections[0], id: `s${n}` })) }],
  ])("refuses %s", (_name, earlier) => {
    expect(() => restoreSite(earlier as never)).toThrow(expect.objectContaining({ name: "SiteError" }));
  });
});

describe("links people type", () => {
  test.each([
    ["maya.dev", "https://maya.dev/"],
    ["github.com/maya?tab=repos", "https://github.com/maya?tab=repos"],
    [" https://maya.dev/a ", "https://maya.dev/a"],
    ["maya@example.com", "mailto:maya@example.com"],
    ["+351 123 456 789", "tel:+351123456789"],
    ["#work", "#work"],
    ["", null],
    ["#", null],
    ["hello", null],
    ["two words.com", null],
    ["//evil.test", null],
    ["javascript:alert(1)", null],
    ["data:text/html,x", null],
  ])("%s", (typed, link) => {
    expect(linkFromText(typed)).toBe(link);
    if (link) expect(linkFromText(textFromLink(link))).toBe(link);
  });
});

describe("the canvas", () => {
  const cssOf = (page: string) => page.match(/<style>([\s\S]*)<\/style>/)![1];

  test("has CSS for every toolbar button, all fonts and hidden sections", async () => {
    const css = cssOf(await renderCanvas(setSectionHidden(samplePortfolio, "intro", true).site));
    for (const name of textClasses) {
      expect(isSafeClass(name)).toBe(true);
      expect(css, name).toContain(`.${name.replace(/[^\w-]/g, "\\$&")}`);
    }
    for (const { family } of allFonts) expect(css).toContain(`@font-face{font-family:"${family}"`);
    expect(css).toContain(".aspect-");
  });

  test("shares the page's policy, and runs no scripts", async () => {
    const canvas = await renderCanvas(samplePortfolio);
    expect(canvas).toContain("default-src 'none'");
    expect(canvas).not.toMatch(/script-src|<script/);
  });

  // The editor sets these variables itself, so they have to be the ones a published page gets.
  const themes = (Object.keys(pairings) as PairingId[]).flatMap((fonts, n) =>
    (["light", "dark"] as const).map((mode): Partial<Theme> => ({
      fonts,
      mode,
      corners: (Object.keys(corners) as Theme["corners"][])[n % 3],
    })),
  );
  test.each(themes)("$fonts, $mode, $corners matches the published page", async (change) => {
    const { site: themed } = setTheme(site, { ...change, colors: { accent: accents[n(change)].color } });
    const css = cssOf(await renderPage(themed)).replace(/\s+/g, " ");
    for (const [name, value] of Object.entries(themeValues(themed.theme))) {
      expect(css).toContain(`${name}: ${value}`);
    }
  });
  const n = ({ fonts }: Partial<Theme>) => Object.keys(pairings).indexOf(fonts as PairingId) % accents.length;
});
