import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { createSite, restoreSite, setTheme } from "./change";
import { setAlign, toggleStyle } from "./edit";
import { renderPage } from "./render";
import { applyTextStyle, controls, resetText, setText, textInfo, textStyles, type Control } from "./text";
import { allFonts, fontFaces, fontIds, fonts, pairingIds, pairings, themeValues, weightsOf, type FontId } from "./theme";
import type { Site } from "./types";

const { site } = createSite({
  sections: [
    {
      name: "Intro",
      html: `<h1 class="text-6xl md:font-medium">Maya</h1><p>Hello <b>you</b></p><div class="font-anton"><p class="x">Tall</p></div><a class="bg-accent hover:bg-ink" href="#intro">Go</a>`,
    },
  ],
});
const idOf = (text: string) => site.sections[0].html.match(new RegExp(`data-id="(\\w+)"[^>]*>${text}`))![1];
const h1 = idOf("Maya");
const classOf = (now: Site) => now.sections[0].html.match(/<h1[^>]*class="([^"]*)"/)?.[1];
const everyControl = Object.keys(controls) as Control[];
const familiesIn = (page: string) => new Set([...page.matchAll(/@font-face\{font-family:"([^"]+)"/g)].map(([, name]) => name));

describe("fonts", () => {
  test("each has its license and every file the CSS asks for", () => {
    for (const { file } of allFonts) {
      expect(readFileSync(`public/fonts/${file}-LICENSE.txt`, "utf8")).toMatch(/SIL Open Font License/i);
    }
    const files = [...fontFaces(allFonts).matchAll(/url\("([^"]+)"\)/g)].map(([, file]) => file);
    expect(files).toHaveLength(readdirSync("public/fonts").filter((name) => name.endsWith(".woff2")).length);
    for (const file of files) expect(existsSync(`public${file}`), file).toBe(true);
  });

  test("every pairing is different, and sites made before there were more keep theirs", () => {
    expect(new Set(pairingIds.map((id) => `${pairings[id].heading} ${pairings[id].body}`)).size).toBe(pairingIds.length);
    expect(pairings).toMatchObject({
      modern: { heading: "geist", body: "geist" },
      editorial: { heading: "fraunces", body: "inter" },
      tech: { heading: "space-grotesk", body: "jetbrains-mono" },
      bold: { heading: "syne", body: "manrope" },
    });
  });

  test("a mix is saved, and one that is a pairing becomes it", () => {
    const mixed = setTheme(site, { fonts: { heading: "limelight", body: "caveat" } }).site;
    expect(restoreSite(JSON.parse(JSON.stringify(mixed))).site).toEqual(mixed);
    expect(themeValues(mixed.theme)).toMatchObject({ "--font-heading": `"Limelight", Georgia, serif`, "--font-body": `"Caveat", cursive` });
    expect(setTheme(site, { fonts: { heading: "anton", body: "inter" } }).site.theme.fonts).toBe("poster");
  });

  test.each([[{ heading: "toString", body: "inter" }], [{ heading: "inter" }], [null], [["inter"]], ["comic"]])("refuses %j", (fonts) => {
    expect(() => setTheme({ ...site, theme: { ...site.theme, fonts: fonts as never } }, {})).toThrow(/Unknown/);
  });

  test("a page only declares the fonts it uses, and preloads its pairing", async () => {
    const page = await renderPage(setTheme(setText(site, h1, "font", "shrikhand").site, { fonts: "classic" }).site);
    expect(familiesIn(page)).toEqual(new Set(["Bodoni Moda", "DM Sans", "Shrikhand", "Anton"]));
    expect([...page.matchAll(/rel="preload" href="([^"]+)"/g)].map(([, file]) => file)).toEqual([
      "/fonts/bodoni-moda-latin-opsz-normal.woff2",
      "/fonts/dm-sans-latin-wght-normal.woff2",
    ]);
    expect(page).toContain(`--font-shrikhand: "Shrikhand"`);
    expect(page).not.toContain("--font-limelight");
  });
});

describe("the Text tab", () => {
  const all = everyControl.flatMap((control) => controls[control].map(({ id }) => [control, id] as const));

  test.each(all)("%s %s goes on, is replaced by the next and comes off again", (control, option) => {
    const change = setText(site, h1, control, option);
    expect(change.removed).toEqual([]);
    expect(textInfo(change.site, h1)?.chosen).toEqual({ [control]: option });
    for (const other of controls[control]) {
      expect(textInfo(setText(change.site, h1, control, other.id).site, h1)?.chosen).toEqual({ [control]: other.id });
    }
    expect(setText(change.site, h1, control, null).site).toEqual(site);
  });

  test.each(textStyles)("the $label style replaces what was there, except the alignment", (style) => {
    const before = setAlign(setText(setText(site, h1, "effect", "mist").site, h1, "slant", "italic").site, h1, "center").site;
    const after = applyTextStyle(before, h1, style).site;
    expect(textInfo(after, h1)).toMatchObject({ style: style.id, chosen: { ...style.style, align: "center" } });
    expect(Object.keys(textInfo(after, h1)!.chosen)).toHaveLength(Object.keys(style.style).length + 1);
    expect(resetText(after, h1).site).toEqual(site);
  });

  test("styles only use weights that their fonts have", () => {
    for (const { style } of textStyles) {
      const font = fonts[style.font as FontId];
      if (font && style.weight) expect(weightsOf(font)).toContain(Number(style.weight));
    }
  });

  test("bold works together with the weights", () => {
    const black = setText(site, h1, "weight", "900").site;
    expect(classOf(toggleStyle(black, h1, "bold", true).site)).toBe("text-6xl md:font-medium font-normal!");
    const light = setText(site, h1, "weight", "300").site;
    expect(classOf(toggleStyle(light, h1, "bold", false).site)).toBe("text-6xl md:font-medium font-bold!");
  });

  test.each([["400", false, "font-bold!"], ["700", true, "font-normal!"]])("bold still works when weight %s was what the design has", (weight, isOn, result) => {
    const same = setText(site, h1, "weight", weight).site;
    expect(classOf(toggleStyle(same, h1, "bold", isOn, isOn).site)).toBe(`text-6xl md:font-medium ${result}`);
  });

  test("knows the font a text shows in, also from around it", () => {
    const themed = setTheme(site, { fonts: "editorial" }).site;
    const fontOf = (text: string) => textInfo(themed, idOf(text))?.font.family;
    expect(["Maya", "Hello", "Tall"].map(fontOf)).toEqual(["Fraunces", "Inter", "Anton"]);
    expect(textInfo(setText(themed, idOf("Tall"), "font", "jost").site, idOf("Tall"))?.font.family).toBe("Jost");
  });

  test("has no effects for a button, whose background they would replace", () => {
    expect(textInfo(site, idOf("Go"))?.canHaveEffect).toBe(false);
    expect(textInfo(setText(site, h1, "effect", "fade").site, h1)?.canHaveEffect).toBe(true);
  });

  test("every font can be chosen", () => {
    expect(controls.font.slice(2).map(({ id }) => id)).toEqual(fontIds);
  });
});
