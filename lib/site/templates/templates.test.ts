import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { restoreSite, setTheme } from "../change";
import { classNames } from "../clean";
import { renderCanvas, renderPage } from "../render";
import { setText, textStyles, applyTextStyle, textInfo } from "../text";
import { contrast, pairingIds } from "../theme";
import { templates } from ".";
import { isTemplateId, templateIds, templateList } from "./list";

const cssName = (name: string) => `.${name.replace(/^\d/, (digit) => `\\3${digit} `).replace(/[^\w\- \\\u0080-\uffff]/g, "\\$&")}`;
/** They only mark something for `group-has-[...]`, or name a group. */
const isMark = (name: string) => /^(first|second|third|early|slow|@container|group\/\w+)$/.test(name);

test("only the three ids count as templates", () => {
  expect(templateIds.every(isTemplateId)).toBe(true);
  for (const other of ["", "toString", "Portfolio", null, undefined, 1, ["links"]]) expect(isTemplateId(other)).toBe(false);
});

describe.each(templateIds)("%s", (id) => {
  const { site, facts } = templates[id];
  const html = site.sections.map((section) => section.html).join("\n");

  test("saves as it is, and every class has CSS", async () => {
    expect(restoreSite(site)).toEqual({ site, removed: [] });
    const page = (await renderPage(site)).replaceAll("\\,", ",");
    const missing = [...new Set(classNames(html))].filter(
      (name) => !isMark(name) && !page.includes(cssName(name).replaceAll("\\,", ",")),
    );
    expect(missing).toEqual([]);
  });

  test("its images are in the app, and each one is described unless it only decorates", () => {
    const images = [...html.matchAll(/<img [^>]*>/g)].map(([tag]) => tag);
    expect(images.length).toBeGreaterThan(2);
    for (const image of images) {
      expect(existsSync(join("public", image.match(/src="([^"]+)"/)![1]))).toBe(true);
      expect(image).toMatch(/ alt="/);
    }
    expect(images.filter((image) => image.includes('alt=""')).length).toBeLessThanOrEqual(1);
  });

  test("links inside the page lead to a section", () => {
    const inside = [...html.matchAll(/href="#([^"]*)"/g)].map(([, target]) => target);
    expect(inside.length).toBeGreaterThan(1);
    for (const target of inside) expect(site.sections.map((section) => section.id)).toContain(target);
  });

  test("loads nothing from anywhere else, and has one main heading", async () => {
    const page = await renderPage(site);
    expect(page).not.toMatch(/(src|url\()=?["']?(https?:)?\/\//);
    expect(page.match(/<h1/g)).toHaveLength(1);
    expect(page).not.toContain("<script");
  });

  test("its text is readable on its page", () => {
    const { paper, ink, accent } = site.theme.colors;
    expect(contrast(ink, paper)).toBeGreaterThan(7);
    if (id !== "portfolio") expect(contrast(accent, paper)).toBeGreaterThan(4.5);
  });

  test("has the facts that an AI fill must not leave behind", () => {
    const words = html.replace(/<[^>]+>/g, " ").toLowerCase();
    for (const fact of facts) expect(words).toContain(fact.toLowerCase());
  });

  test("takes every pairing and every text style", async () => {
    const heading = html.match(/<h1 data-id="(\w+)"/)![1];
    for (const fonts of pairingIds) expect(setTheme(site, { fonts }).removed).toEqual([]);
    for (const style of textStyles) {
      const change = applyTextStyle(site, heading, style);
      expect(change.removed).toEqual([]);
      expect(textInfo(change.site, heading)?.style).toBe(style.id);
    }
    const canvas = await renderCanvas(setText(site, heading, "font", "anton").site);
    expect(canvas).toContain('font-family:"Anton"');
  });

  test("is listed with words for the people choosing", () => {
    for (const words of Object.values(templateList[id])) expect(words).toBeTruthy();
  });
});
