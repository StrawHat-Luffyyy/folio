import { describe, expect, test } from "vitest";
import { createSite, type Change } from "./change";
import { attribute, elements, parse } from "./clean";
import { addedImageClasses, addImage, findImage, replaceImage, setImageText } from "./edit";
import { renderCanvas, renderPage } from "./render";
import { templates } from "./templates";

const host = process.env.NEXT_PUBLIC_BLOB_HOST;
const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
const image = { src: `https://${host}/sites/${id}/${id}.webp`, width: 800, height: 600 };

const imagesIn = (html: string) => [...elements(parse(html))].filter(({ tagName }) => tagName === "img");
const show = ({ site }: Change, section = 0) =>
  imagesIn(site.sections[section].html).map((node) => [attribute(node, "src"), attribute(node, "alt")]);

const { site } = createSite({
  sections: [
    {
      name: "Hero",
      html: `<div><img src="/samples/cup.webp" alt="A cup" width="4" height="3" class="w-full"><img src="/samples/cup.webp" alt="Small cup"><img src="/samples/arches.webp" alt="Arches"></div>`,
    },
    { name: "Work", html: `<img src="/samples/cup.webp" alt="Same cup">` },
  ],
});
const first = attribute(imagesIn(site.sections[0].html)[0], "data-id")!;

describe("replacing an image", () => {
  const change = replaceImage(site, first, image);

  test("changes the same photo in that section only, and drops what described the old one", () => {
    expect(show(change)).toEqual([[image.src, ""], [image.src, ""], ["/samples/arches.webp", "Arches"]]);
    expect(show(change, 1)).toEqual([["/samples/cup.webp", "Same cup"]]);
  });

  test("keeps the element, its look and nothing of the old size", () => {
    const [node] = imagesIn(change.site.sections[0].html);
    expect(attribute(node, "data-id")).toBe(first);
    expect(attribute(node, "class")).toBe("w-full");
    expect(attribute(node, "width")).toBeUndefined();
  });

  test("says so when the image is gone", () => {
    expect(() => replaceImage(site, "gone1234", image)).toThrow("no longer on the page");
  });

  test("works for every image of every template", () => {
    let count = 0;
    for (const { site } of Object.values(templates)) {
      for (const { html } of site.sections) {
        for (const node of imagesIn(html)) {
          const next = replaceImage(site, attribute(node, "data-id")!, image).site;
          expect(JSON.stringify(next)).toContain(image.src);
          count++;
        }
      }
    }
    expect(count).toBeGreaterThan(8);
  });
});

test.each(["photo", "wide"] as const)("adds a %s at the end of a section, with room kept free for it", (shape) => {
  const change = addImage(site, "work", image, shape);
  expect(change.removed).toEqual([]);
  expect(show(change, 1).at(-1)).toEqual([image.src, ""]);
  const html = change.site.sections[1].html;
  expect(html).toContain(`width="800" height="600"`);
  const added = findImage(change.site, "work", image.src)!;
  expect(attribute(imagesIn(html).at(-1)!, "data-id")).toBe(added);
  expect(show(setImageText(change.site, added, `  Me & "you"\n `), 1).at(-1)).toEqual([image.src, `Me & "you"`]);
});

test("pages may load images from our uploads and nowhere else", async () => {
  const html = await renderPage(addImage(site, "work", image, "wide").site);
  expect(html).toContain(image.src);
  expect(html.match(/img-src [^;]*/)?.[0]).toBe(`img-src 'self' https://${host}/sites/`);
});

test("the canvas has the CSS for an image before one is added", async () => {
  const canvas = await renderCanvas(site);
  const after = await renderCanvas(addImage(addImage(site, "work", image, "wide").site, "work", image, "photo").site);
  const css = (html: string) => html.match(/<style>([\s\S]*?)<\/style>/)![1];
  expect(addedImageClasses.length).toBeGreaterThan(5);
  expect(css(canvas).length).toBe(css(after).length);
});
