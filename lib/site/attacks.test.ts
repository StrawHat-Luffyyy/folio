import { createHash } from "node:crypto";
import { defaultTreeAdapter as tree, parse, type DefaultTreeAdapterTypes as Dom } from "parse5";
import { compile } from "tailwindcss";
import { describe, expect, test, vi } from "vitest";
import { createSite, insertSection, replaceSection, restoreSite, updateElement } from "./change";
import { cleanHtml, isOwnImage, isSafeClass, safeLink } from "./clean";
import { counterScript } from "./counter";
import { renderPage } from "./render";
import { samplePortfolio } from "./sample";
import type { Site } from "./types";

/** Every one of these tries to run code, load something from elsewhere or take the page over. */
const attacks: Record<string, string> = {
  "plain script": `<script>alert(1)</script>`,
  "script from another site": `<script src="https://evil.test/x.js"></script>`,
  "script in odd case": `<ScRiPt>alert(1)</sCrIpT>`,
  "script split by a script": `<scr<script>ipt>alert(1)</scr</script>ipt>`,
  "unclosed script": `<p>hi</p><script>alert(1)`,
  "script with junk in its tags": `<script/x>alert(1)</script foo>`,
  "script behind a comment": `<!--><script>alert(1)</script>-->`,
  "script behind a broken comment": `<!--a--!><img src=x onerror=alert(1)>-->`,
  "script in svg": `<svg><script>alert(1)</script></svg>`,
  "script in svg foreignObject": `<svg><foreignObject><body onload=alert(1)><script>alert(1)</script></foreignObject></svg>`,
  "svg onload": `<svg/onload=alert(1)>`,
  "svg link": `<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>`,
  "svg use": `<svg><use href="data:image/svg+xml,<svg id=x onload=alert(1)>#x"></use></svg>`,
  "svg animate": `<svg><a><animate attributeName=href values=javascript:alert(1) /><text>x</text></a></svg>`,
  "math link": `<math><maction xlink:href="javascript:alert(1)">x</maction></math>`,
  "math and style confusion": `<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=alert(1)&gt;">`,
  "form and math confusion": `<form><math><mtext></form><form><mglyph><style></math><img src onerror=alert(1)>`,
  "svg and style confusion": `<svg></p><style><a id="</style><img src=1 onerror=alert(1)>">`,
  "noscript confusion": `<noscript><p title="</noscript><img src=x onerror=alert(1)>">`,
  "script in noscript": `<noscript><script>alert(1)</script></noscript>`,
  "script in template": `<template><script>alert(1)</script></template>`,
  "shadow root": `<div><template shadowrootmode="open"><img src=x onerror=alert(1)></template></div>`,
  "textarea confusion": `<textarea></textarea><img src=x onerror=alert(1)><textarea>`,
  "title confusion": `<title><p title="</title><img src=x onerror=alert(1)>">`,
  "xmp confusion": `<xmp><p title="</xmp><img src=x onerror=alert(1)>">`,
  "escaped text made real": `<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>`,
  "table that throws things out": `<table><script>alert(1)</script><img src=x onerror=alert(1)><tr><td><iframe></iframe></table>`,

  "onerror": `<img src=x onerror=alert(1)>`,
  "onerror in odd case": `<IMG SRC=x OnErRoR="alert(1)">`,
  "onerror on an allowed image": `<img src="/samples/cup.webp" onerror="alert(1)" onload="alert(1)">`,
  "handler after slashes": `<p/onclick=alert(1)/onmouseover=alert(2)>x</p>`,
  "handler after a broken quote": `<p title="a"onclick="alert(1)">x</p>`,
  "handler with a newline": `<p title="a"\nonclick\n=\n"alert(1)">x</p>`,
  "handler on details": `<details open ontoggle=alert(1)><summary>x</summary></details>`,
  "handler on focus": `<a href="#x" autofocus tabindex=0 onfocus=alert(1)>x</a>`,
  "handler on an unknown tag": `<x-y onpointerenter=alert(1) autofocus>x</x-y>`,
  "handler on animation": `<p style="animation:spin 1s" onanimationstart=alert(1)>x</p>`,
  "handler on body": `<body onload=alert(1)><p>x</p></body>`,
  "popover handler": `<div popover onbeforetoggle=alert(1) id=p>x</div><button popovertarget=p>x</button>`,

  "iframe": `<iframe src="https://evil.test"></iframe>`,
  "iframe with javascript": `<iframe src="javascript:alert(1)"></iframe>`,
  "iframe srcdoc": `<iframe srcdoc="<script>alert(1)</script>"></iframe>`,
  "frameset": `<frameset><frame src="javascript:alert(1)"></frameset>`,
  "object": `<object data="javascript:alert(1)"><p>x</p></object>`,
  "embed": `<embed src="https://evil.test/x.swf">`,
  "form": `<form action="https://evil.test"><input name=password><button formaction="javascript:alert(1)">Go</button></form>`,
  "isindex": `<isindex type=image src=1 onerror=alert(1)>`,
  "meta refresh": `<meta http-equiv="refresh" content="0;url=https://evil.test">`,
  "base": `<base href="https://evil.test/"><a href="/x">x</a>`,
  "linked stylesheet": `<link rel="stylesheet" href="https://evil.test/x.css">`,
  "style tag": `<style>@import "https://evil.test/x.css";</style>`,
  "style attribute": `<p style="background:url(https://evil.test/x.png)">x</p>`,
  "video": `<video src="https://evil.test/x.mp4" poster="https://evil.test/x.png" onerror=alert(1)></video>`,
  "import map": `<script type="importmap">{"imports":{}}</script>`,

  "javascript link": `<a href="javascript:alert(1)">x</a>`,
  "javascript link in odd case": `<a href="JaVaScRiPt:alert(1)">x</a>`,
  "javascript link with a tab": `<a href="java\tscript:alert(1)">x</a>`,
  "javascript link with a newline": `<a href="java\nscript:alert(1)">x</a>`,
  "javascript link with entities": `<a href="&#106;avascript&colon;alert(1)">x</a>`,
  "javascript link with an entity tab": `<a href="java&Tab;script:alert(1)">x</a>`,
  "javascript link after control characters": `<a href="\u0001\u0002 javascript:alert(1)">x</a>`,
  "javascript link after a space": `<a href="  javascript:alert(1)">x</a>`,
  "data link": `<a href="data:text/html,<script>alert(1)</script>">x</a>`,
  "vbscript link": `<a href="vbscript:msgbox(1)">x</a>`,
  "blob link": `<a href="blob:https://evil.test/1">x</a>`,
  "file link": `<a href="file:///etc/passwd">x</a>`,
  "link with a ping": `<a href="https://github.com/" ping="https://evil.test">x</a>`,
  "image map": `<map name=m><area href="javascript:alert(1)"></map>`,

  "image from another site": `<img src="https://evil.test/x.png">`,
  "image without a scheme": `<img src="//evil.test/x.png">`,
  "image with backslashes": `<img src="/\\evil.test/x.png">`,
  "image that climbs out": `<img src="/samples/../api/delete.png">`,
  "image from our own api": `<img src="/api/delete?x=.png">`,
  "image that looks like ours": `<img src="https://evil.test/samples/cup.webp">`,
  "image with data": `<img src="data:image/svg+xml,<svg onload=alert(1)>">`,
  "image srcset": `<img src="/samples/cup.webp" srcset="https://evil.test/x.png 2x">`,
  "picture source": `<picture><source srcset="https://evil.test/x.png"><img src="/samples/cup.webp"></picture>`,
  "name on a link, an image and a list": `<a name="body" href="#x">x</a><img name="cookie" src="/samples/cup.webp"><ul name="main"><li>x</li></ul>`,
  "handler on a named fold": `<details name="x" ontoggle=alert(1) onbeforetoggle=alert(1) open><summary name="y">x</summary></details>`,
  "old background attribute": `<table background="https://evil.test/x.png"><tr><td background="//evil.test/x.png">x</td></tr></table>`,
};

/** Class names that would style something outside their section, such as the "Made with Folio" badge. */
const outsideClasses = [
  `[body:has(&)_.folio-badge]:hidden!`,
  `[body:has(&)_.folio-badge]:[display:none]`,
  `[&,.folio-badge]:hidden!`,
  `[&:not(a,b),.folio-badge]:hidden!`,
  `[&[title=","],.folio-badge]:hidden!`,
  `[:is(&,.folio-badge)]:hidden!`,
  `[.folio-badge:not(&)]:hidden!`,
  `[html:has(&)]:hidden`,
  `md:[body:has(&)_.folio-badge]:hidden!`,
  `[&_p]:[body:has(&)_.folio-badge]:hidden!`,
];

/** Class names that would put something unsafe in the page's CSS. */
const badClasses = [
  `bg-[url(https://evil.test/x.png)]`,
  `bg-[url('https://evil.test/x.png')]`,
  `bg-[URL(//evil.test)]`,
  `bg-[image:url(//evil.test)]`,
  `bg-[u\\72l(https://evil.test/x)]`,
  `bg-[url(/samples/cup.webp),url(//evil.test)]`,
  `bg-[url(/samples/../api/x.png)]`,
  `bg-[image-set("https://evil.test/x"_1x)]`,
  `bg-[-webkit-image-set(url(//evil.test)_1x)]`,
  `bg-[cross-fade(url(//evil.test),red)]`,
  `hover:bg-[url(//evil.test)]`,
  `md:hover:before:content-[url(//evil.test)]`,
  `list-[url(//evil.test)]`,
  `cursor-[url(//evil.test),auto]`,
  `[background:url(//evil.test)]`,
  `[--x:url(https://evil.test)]`,
  `[mask-image:src("https://evil.test")]`,
  `[@import_"https://evil.test"]:flex`,
  `[&:is(</style>)]:flex`,
  `before:content-['</style><script>alert(1)</script>']`,
  `p-[1px}body{display:none]`,
  `p-[1px;color:red]`,
  `w-[calc(1px]`,
  `w-[1px)]`,
  `before:content-['x]`,
  `w-[/*]`,
  `w-[expression(alert(1))]`,
  `bg-(--x,url(//evil.test))`,
  `bg-(image:--x,url(//evil.test))`,
  `bg-(--x,image-set('//evil.test'_1x))`,
  `bg-accent/(--x,url(//evil.test))`,
  `[&>li]:bg-(--x,url(//evil.test))`,
  `supports-(--x:url(//evil.test)):flex`,
  `w-(--x,calc(1px)`,
  `w-(--x]`,
  ...outsideClasses,
];

const quote = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
for (const name of badClasses) attacks[`class ${name}`] = `<p class="flex ${quote(name)}">x</p>`;

const ALLOWED_ATTRIBUTE =
  /^(class|data-id|hidden|title|lang|dir|role|aria-[a-z]+|href|src|alt|width|height|loading|datetime|start|reversed|open|colspan|rowspan|scope|span)$/;
const FORBIDDEN_TAG =
  /^(script|iframe|frame|frameset|object|embed|form|input|button|textarea|select|svg|math|template|noscript|base|area|video|audio|source|animate|use|foreignobject)$/i;

function* walk(node: Dom.Node): Generator<Dom.Element> {
  if (tree.isElementNode(node)) yield node;
  if ("childNodes" in node) for (const child of node.childNodes) yield* walk(child);
}

/** Reads the finished page like a browser and checks each element against the rules. */
async function expectSafe(site: Site) {
  const page = await renderPage(site);
  const document = parse(page);
  const body = [...walk(document)].find((node) => node.tagName === "body")!;

  expect([...walk(document)].filter((node) => FORBIDDEN_TAG.test(node.tagName))).toEqual([]);
  for (const node of walk(body)) {
    if (["body", "main"].includes(node.tagName)) continue;
    const isWrapper = node.tagName === "section" && node.attrs[0]?.name === "id";
    expect(node.tagName).not.toMatch(/^(style|link|meta|title)$/);
    for (const { name, value } of node.attrs) {
      if (isWrapper && name === "id") continue;
      // On other elements a name can become a variable on the document.
      if (node.tagName === "details" && name === "name") continue;
      expect(name).toMatch(ALLOWED_ATTRIBUTE);
      if (name === "href") expect(value).toMatch(/^(https?:|mailto:|tel:|#)/);
      if (name === "src") expect(value).toMatch(/^\/samples\/[\w-]+\.webp$/);
    }
  }

  const css = [...walk(document)].filter((node) => node.tagName === "style");
  expect(css).toHaveLength(1);
  const text = (css[0].childNodes[0] as Dom.TextNode).value;
  expect(text).not.toMatch(/evil|image-set|@import|expression\(|<\//i);
  for (const [, url] of text.matchAll(/url\(\s*["']?([^"')]*)/gi)) {
    expect(url).toMatch(/^\/(fonts|samples)\/[\w-]+\.(woff2|webp)$/);
  }

  for (const { html } of site.sections) {
    expect(cleanHtml(html), "cleaning again changes nothing").toEqual({ html, removed: [] });
  }
}

const start = createSite({ sections: [{ name: "Work", html: `<div><p>Hello</p></div>` }] }).site;
const paragraph = start.sections[0].html.match(/<p data-id="(\w+)"/)![1];

describe.each(Object.entries(attacks))("%s", (_name, html) => {
  test("is removed from a new section", async () => {
    await expectSafe(insertSection(start, { name: "Attack", html }).site);
  });

  test("is removed from a replaced section", async () => {
    await expectSafe(replaceSection(start, "work", { html }).site);
  });

  test("is removed from an updated element", async () => {
    await expectSafe(updateElement(start, paragraph, `<div>${html}</div>`).site);
  });

  test("is removed from a restored version", async () => {
    const [work] = start.sections;
    await expectSafe(restoreSite({ ...start, sections: [{ ...work, html }] }).site);
  });
});

test("says what it removed", () => {
  const { removed } = cleanHtml(
    `<p onclick="x()" style="color:red" class="flex bg-[url(//evil.test)]"><script>x</script><a href="javascript:x()">a</a><img src="//evil.test/a.png"></p>`,
  );
  expect(removed).toEqual([
    "onclick on <p>",
    "style on <p>",
    "class bg-[url(//evil.test)]",
    "<script>",
    "link to javascript:x()",
    "image from //evil.test/a.png",
    "an image without an allowed address",
  ]);
});

test.each(badClasses)("refuses the class %s", (name) => {
  expect(isSafeClass(name)).toBe(false);
});

test("the class attacks are real: Tailwind would put them in the CSS", async () => {
  const css = (await compile("@tailwind utilities;")).build([badClasses[0], badClasses[4], badClasses[18]]);
  expect(css).toContain("url(https://evil.test/x.png)");
  expect(css).toContain("u\\72l(https://evil.test/x)");
  expect(css).toMatch(/:is\(<\/style/);
});

test("the classes that reach outside are real too", async () => {
  for (const name of outsideClasses) {
    const css = (await compile("@theme { --breakpoint-md: 48rem; } @tailwind utilities;")).build([name]);
    // Without the class's own name, which has the same words in it.
    expect(css.replace(/(?:\\.|[\w-])*\\\[(?:\\.|[\w-])*/g, "")).toMatch(/\.folio-badge|html/);
  }
});

test("refuses HTML that is huge, and survives HTML that is absurdly deep", () => {
  expect(() => cleanHtml("x".repeat(100_001))).toThrow(/too long/);
  // Short enough as written, too long once every element has an id.
  expect(() => cleanHtml("<b>x</b>".repeat(8_000))).toThrow(/too long/);
  expect(() => cleanHtml(42 as never)).toThrow(/has to be text/);
  const { html, removed } = cleanHtml("<div>".repeat(5_000) + "deep");
  expect(html.match(/<div/g)).toHaveLength(40);
  expect(removed).toEqual(["elements nested too deeply"]);
  expect(cleanHtml("<x-y>".repeat(5_000) + "deep").html).toBe("");
});

describe("safe content stays", () => {
  const keep = (html: string) => cleanHtml(html).html.replace(/ data-id="\w+"/g, "");

  test.each([
    `<h2 class="text-3xl md:text-5xl hover:text-accent">Work</h2>`,
    `<p>Łukasz &amp; <b>Zoë</b> — <i>1 &lt; 2</i></p>`,
    `<ul role="list"><li>One</li><li hidden="">Two</li></ul>`,
    `<table><tbody><tr><th scope="row">A</th><td colspan="2">B</td></tr></tbody></table>`,
    `<details open=""><summary>Why?</summary><p>Because.</p></details>`,
    `<details name="prints"><summary>One</summary></details>`,
    `<img src="/samples/cup.webp" alt="A cup" loading="lazy">`,
    `<a href="https://github.com/maya?tab=repos" aria-label="GitHub">Code</a>`,
    `<time datetime="2026-01">January</time>`,
  ])("%s", (html) => expect(keep(html)).toBe(html));

  test("the words inside tags that go", () => {
    expect(keep(`<form><p>Ask me</p><input></form><center>Hi</center>`)).toBe("<p>Ask me</p>Hi");
  });

  test.each([
    ["https://github.com/maya", "https://github.com/maya"],
    ["http://example.com", "http://example.com/"],
    ["mailto:maya@example.com", "mailto:maya@example.com"],
    ["tel:+351123456789", "tel:+351123456789"],
    ["#work", "#work"],
    ["/settings", null],
    ["github.com/maya", null],
  ])("link %s", (link, saved) => expect(safeLink(link)).toBe(saved));

  test.each([
    "flex",
    "-mt-2",
    "w-1/2",
    "bg-accent/20",
    "hover:text-accent!",
    "@container",
    "@md:grid-cols-2",
    "text-[clamp(4rem,12vw,9.5rem)]",
    "w-[calc(100%-(2rem+1px))]",
    "grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]",
    "bg-[url(/samples/cup.webp)]",
    "bg-[linear-gradient(to_right,var(--color-ink),transparent)]",
    "before:content-['→']",
    "[&>li]:mt-2",
    "bg-(--color-accent)",
    "[&>li]:w-(--spacing)",
    "w-(--x,calc(100%-1rem))",
    "[&:nth-child(3)]:flex",
    "[&:not(:last-child)]:border-b",
    "[&:is(h2,h3)]:mt-2",
    "[&[title=',']]:mt-2",
    "md:[&_p]:hover:mt-2",
    "has-[a,b]:flex",
    "group-[.is-open]:flex",
    "before:content-['a:b,c']",
    "[color:red]",
  ])("class %s", (name) => expect(isSafeClass(name)).toBe(true));

  test("only our own image folder counts as ours", () => {
    expect(isOwnImage("/samples/arches.webp")).toBe(true);
    expect(isOwnImage("/samples/arches.svg")).toBe(false);
    expect(isOwnImage("/samples/arches.webp?x=1")).toBe(false);
  });

  const store = `https://${process.env.NEXT_PUBLIC_BLOB_HOST}`;
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const upload = `${store}/sites/${id}/${id}.webp`;

  test("an uploaded image is ours, also in a class", () => {
    expect(isOwnImage(upload)).toBe(true);
    expect(isSafeClass(`bg-[url(${upload})]`)).toBe(true);
    expect(cleanHtml(`<img src="${upload}" alt="">`).removed).toEqual([]);
  });

  test.each([
    ["another store", upload.replace("folio-test", "evil")],
    ["a longer host", upload.replace(".com/", ".com.evil.test/")],
    ["a host in front", upload.replace("https://", "https://evil.")],
    ["our host as a name", upload.replace("https://", "https://evil.test/")],
    ["our host as a user", upload.replace(".com/", ".com@evil.test/")],
    ["plain http", upload.replace("https", "http")],
    ["no scheme", upload.replace("https:", "")],
    ["a port", upload.replace(".com/", ".com:8443/")],
    ["a query", `${upload}?x=1`],
    ["a fragment", `${upload}#x`],
    ["a line after it", `${upload}\n`],
    ["another folder", upload.replace("/sites/", "/other/")],
    ["climbing out", `${store}/sites/${id}/../${id}.webp`],
    ["climbing out, encoded", `${store}/sites/%2e%2e/${id}.webp`],
    ["another type", upload.replace(".webp", ".svg")],
    ["no id", `${store}/sites/${id}/photo.webp`],
    ["capitals", upload.replace("folio-test", "FOLIO-TEST")],
  ])("not ours: %s", (_what, address) => {
    expect(isOwnImage(address)).toBe(false);
    expect(isSafeClass(`bg-[url(${address})]`)).toBe(false);
    expect(cleanHtml(`<img src="${address}">`).html).toBe("");
  });

  test("without a store, no upload is ours", () => {
    vi.stubEnv("NEXT_PUBLIC_BLOB_HOST", "");
    expect(isOwnImage(upload)).toBe(false);
    expect(isOwnImage(`https:///sites/${id}/${id}.webp`)).toBe(false);
    vi.unstubAllEnvs();
  });
});

test("a live page has the counter and nothing else that runs, whatever its title is", async () => {
  const evil = `"><script>alert(1)</script><meta http-equiv="refresh" content="0;url=//evil.test">`;
  const site = createSite({ ...samplePortfolio, info: { title: `${evil}'`, description: evil } }).site;
  const live = {
    siteId: "11111111-1111-4111-8111-111111111111",
    url: "https://folio.test/s/maya",
    card: "https://folio.test/s/maya/card.png?v=1",
  };
  const document = parse(await renderPage(site, live));
  const nodes = [...walk(document)];
  const scripts = nodes.filter(({ tagName }) => tagName === "script");
  expect(scripts).toHaveLength(1);
  const code = (scripts[0].childNodes[0] as Dom.TextNode).value;
  expect(code).toBe(counterScript(live.siteId));
  const metas = nodes.filter(({ tagName }) => tagName === "meta").map(({ attrs }) => attrs);
  const named = (name: string) =>
    metas.find((attrs) => attrs.some(({ value }) => value === name))?.find((attr) => attr.name === "content")?.value;
  expect(metas.filter((attrs) => attrs.some(({ name }) => name === "http-equiv"))).toHaveLength(1);
  expect(named("og:title")).toBe(site.info.title);
  expect(named("og:description")).toBe(site.info.description);
  const hash = createHash("sha256").update(code).digest("base64");
  expect(named("Content-Security-Policy")).toContain(`script-src 'sha256-${hash}';`);
});

test("the counter takes only an id", () => {
  expect(() => counterScript(`";alert(1);"`)).toThrow();
});
