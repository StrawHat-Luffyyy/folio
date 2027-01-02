import { describe, expect, test } from "vitest";
import { cleanHtml } from "./clean";
import { templates } from "./templates";
import { templateIds } from "./templates/list";
import { listedLinks, withLongerList, withWords, wordsIn, type NewWords } from "./words";

const bare = (html: string) => html.replace(/ data-id="\w+"/g, "");
const change = (html: string, ...changes: (NewWords | undefined)[]) => {
  const clean = cleanHtml(html).html;
  const ids = wordsIn(clean).map(({ id }) => id);
  return bare(cleanHtml(withWords(clean, new Map(changes.flatMap((c, i) => (c ? [[ids[i], c]] : []))))).html);
};

test("reads each text once, with what stands out and without decoration", () => {
  const { html } = cleanHtml(
    `<h1>Give<br>me <em>a  minute.</em></h1><p><span>01 / 03</span> <span>Rhythm</span></p><h2><a href="mailto:a@b.co">a@b.co <span aria-hidden="true">↗</span></a></h2><a href="#x">Up</a>`,
  );
  expect(wordsIn(html).map(({ tag, words, link }) => [tag, words, link])).toEqual([
    ["h1", "Give\nme *a minute.*", null],
    ["span", "Rhythm", null],
    ["a", "a@b.co", "mailto:a@b.co"],
    ["a", "Up", null],
  ]);
  expect(wordsIn(html).at(-1)?.section).toBe("x");
});

test("writes words back in the same styles, and keeps the arrow", () => {
  expect(change(`<h1 class="a">Ann <i class="b">Lee</i></h1>`, { words: "Bo *Ek*" })).toBe(`<h1 class="a">Bo <i class="b">Ek</i></h1>`);
  expect(change(`<h1>One<br>two <em>three</em></h1>`, { words: "*A*\nb *c*" })).toBe("<h1><em>A</em><br>b <em>c</em></h1>");
  expect(change(`<p>Go <span aria-hidden="true">↗</span></p>`, { words: "Leave" })).toBe(`<p>Leave <span aria-hidden="true">↗</span></p>`);
  expect(change(`<p>Notes<span aria-hidden="true">✳</span></p>`, { words: "Logs" })).toBe(`<p>Logs<span aria-hidden="true">✳</span></p>`);
  // Nothing to style it with, and no line breaks in the design.
  expect(change("<p>Plain</p>", { words: "So *very*\nplain" })).toBe("<p>So very plain</p>");
});

test("words stay words, whatever is in them", () => {
  expect(change("<p>Hi</p>", { words: `<img src=x onerror="a()"> & <b>` })).toBe(`<p>&lt;img src=x onerror="a()"&gt; &amp; &lt;b&gt;</p>`);
});

test("hides a text together with what only belonged to it", () => {
  const html = `<div><figure><img src="/samples/arches.webp" alt=""><p>A</p><p>B</p></figure><p>C</p></div>`;
  expect(change(html, { words: null }, { words: null })).toMatch(/<figure hidden="">/);
  const caption = `<figure><img src="/samples/arches.webp" alt=""><figcaption>A</figcaption></figure>`;
  expect(change(caption + caption, { words: null }, { words: null })).not.toContain("<figure hidden");
  const one = change(html, { words: null });
  expect(one).toMatch(/<p hidden="">\[Your text\]<\/p><p>B<\/p>/);
  expect(one).not.toContain("<figure hidden");
});

test("a fold goes when there is nothing left to open, and a switch stays", () => {
  const fold = "<details><summary><span>More</span></summary><p>All of it</p></details>";
  expect(wordsIn(cleanHtml(fold).html).map((text) => text.fold)).toEqual(["opens", "in"]);
  expect(change(fold, undefined, { words: null })).toMatch(/^<details hidden="">/);
  expect(change(fold, { words: null })).toMatch(/\[Your text\].*All of it/);
  expect(change(fold, { words: null })).not.toContain("hidden");
  expect(change("<details><summary><span>A</span></summary></details>", { words: "B" })).not.toContain("hidden");
});

test("a list of links grows, and each has its own id", () => {
  const rows = '<div><p>Hi</p><a href="https://a.test/" class="p-2">A <span aria-hidden="true">↗</span></a><a href="https://b.test/">B</a></div>';
  const { html } = cleanHtml(rows);
  const longer = withLongerList(html, 4);
  expect(wordsIn(longer).map(({ words }) => words)).toEqual(["Hi", "A", "A", "A", "B"]);
  expect(new Set(listedLinks(longer)).size).toBe(4);
  expect(longer.match(/↗/g)).toHaveLength(3);
  expect(withLongerList(html, 2)).toBe(html);
  const alone = cleanHtml('<p>Hi</p><a href="https://a.test/">A</a><a href="#x">Up</a>').html;
  expect(withLongerList(alone, 4)).toBe(alone);
});

test("a link gets its new address, or none", () => {
  const html = `<a href="mailto:a@b.co">a@b.co</a>`;
  expect(change(html, { words: "c@d.co", link: "mailto:c@d.co" })).toBe(`<a href="mailto:c@d.co">c@d.co</a>`);
  expect(change(html, { words: "[Add your email]" })).toBe("<a>[Add your email]</a>");
});

test("links to sections follow their new names, and go when the section does", () => {
  const { html } = cleanHtml(`<nav><a href="#work">Work</a><a href="#bio">Bio</a></nav>`);
  const next = withWords(html, new Map(), new Map([["work", "jobs"], ["bio", null]]));
  expect(bare(next)).toBe(`<nav><a href="#jobs">Work</a><a href="#bio" hidden="">Bio</a></nav>`);
});

test("makes type that grows with the screen smaller, at each size", () => {
  const html = `<h1 class="text-[20vw] leading-none md:text-[min(10vw,20vh)]">Ann</h1>`;
  expect(change(html, { words: "Annabelle", scale: 0.5 })).toContain(`class="text-[10vw] leading-none md:text-[min(5vw,10vh)]"`);
  expect(change(`<h2 class="text-[clamp(40px,8vw,100px)]"><a href="#x">Ann</a></h2>`, { words: "B", scale: 0.5 })).toContain("clamp(20px,4vw,50px)");
  expect(change(`<p class="text-[20px]">Ann</p>`, { words: "B", scale: 0.5 })).toContain("text-[20px]");
});

describe.each(templateIds)("%s", (id) => {
  const { site, room = {} } = templates[id];

  test("putting its own words back changes nothing", () => {
    for (const { html } of site.sections) {
      const own = new Map(wordsIn(html).map(({ id, words, link }) => [id, { words, link }]));
      const text = (from: string) => bare(from).replace(/\s+/g, " ");
      expect(text(cleanHtml(withWords(html, own)).html)).toBe(text(html));
    }
  });

  test("every address is on a text, so that none of them can stay behind", () => {
    for (const { html } of site.sections) {
      const all = [...html.matchAll(/href="(?!#)([^"]+)"/g)].map(([, href]) => href);
      expect(wordsIn(html).flatMap(({ link }) => link ?? [])).toEqual(all);
    }
  });

  test("the texts with little room are there", () => {
    const words = site.sections.flatMap(({ html }) => wordsIn(html)).map((text) => text.words);
    for (const text of Object.keys(room)) expect(words).toContain(text);
  });
});
