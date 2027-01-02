import "server-only";
import { z } from "zod";
import { briefAnswer, type Brief } from "@/lib/site/build";
import { insertSection, replaceSection, setPageInfo, setSectionHidden, setTheme } from "@/lib/site/change";
import { linkFromText, textFromLink } from "@/lib/site/edit";
import { templates, type Template } from "@/lib/site/templates";
import { templateList, type TemplateId } from "@/lib/site/templates/list";
import { SiteError, type Site } from "@/lib/site/types";
import { growsWithScreen, listedLinks, withLongerList, withWords, wordsIn, type NewWords, type Words } from "@/lib/site/words";
import { AiError, generate, type Answer, type Job } from "./generate";
import { contentRules, quote } from "./rules";

/*
 * Puts someone's own words in a template. The design is done, so the model gets the sample's texts
 * and returns new ones. It never sees or writes HTML.
 */

const role = `You are the copywriter of Folio, which makes one-page websites. Someone chose a finished design, which is filled with a made-up sample. You replace the sample's words with theirs.

${contentRules}
- The sample is made up. Nothing in it is true for this person: no name, place, date, price, product or story from it may stay.`;

const { title, description, audience } = briefAnswer.shape;
const names = (count: number) =>
  z
    .array(briefAnswer.shape.sections.element.shape.name)
    .length(count)
    .describe(
      "A name for each section of the design, in the same order: one or two plain words for all that it shows, as in a menu. Keep a name that still fits. One that shows two products is never named after one of them.",
    );

const planFor = (template: TemplateId) =>
  z.object({ audience, title, description, names: names(templates[template].site.sections.length) });
type Plan = z.infer<ReturnType<typeof planFor>>;

const sample = ({ site }: Template) =>
  site.sections
    .map(({ name, html }) => `${name}:\n${wordsIn(html).map(({ words }) => `  ${JSON.stringify(words)}`).join("\n")}`)
    .join("\n");

export const askForPlan = (job: Job, prompt: string, template: TemplateId) =>
  generate({
    job,
    name: "fill_plan",
    tier: "fast",
    instructions: `${role}\n\nFirst decide who the page is for, its title and description, and what its sections are called. The words themselves come later.`,
    prompt: [
      quote("request", prompt),
      `The design, a ${templateList[template].category.toLowerCase()}: ${templates[template].direction}`,
      `The sample's words, by section:\n${sample(templates[template])}`,
      "Now plan the words.",
    ].join("\n\n"),
    schema: planFor(template),
  });

/** Gives the page the template's look and its own title, and the sections to come their ids. */
export function applyPlan(site: Site, template: TemplateId, plan: Plan, prompt: string): { site: Site; brief: Brief } {
  const { site: design, direction } = templates[template];
  const isOurs = (old: string, words: string) => leftover(old, words, templates[template], prompt) !== null;
  const info = {
    // It can become the main heading too.
    title: isOurs(design.info.title, plan.title) ? "[Your name]" : plan.title,
    description: isOurs(design.info.description, plan.description) ? "" : plan.description,
  };
  const next = setPageInfo(setTheme(site, design.theme).site, info).site;
  let trial = next;
  const sections = design.sections.map(({ name: old }, i) => {
    const name = plan.names[i] ?? old;
    trial = insertSection(trial, { name, html: "<p>…</p>" }).site;
    return { id: trial.sections[trial.sections.length - 1].id, name, purpose: `As ${old} in the design`, layout: "As in the design" };
  });
  return { site: next, brief: { audience: plan.audience, direction, sections } };
}

const answer = z.object({
  texts: z.array(
    z.object({
      number: z.number().int().describe("The text's number in the list"),
      words: z.string().describe("The new words. Empty to leave this text out."),
      link: z.string().describe("Only for a text that is a link: an address that was given, such as mailto:name@domain. Otherwise empty."),
    }),
  ),
});
type Texts = z.infer<typeof answer>["texts"];

const instructions = `${role}

You get the texts of one section as a numbered list. Answer with every number once.
- Each text keeps its job: a name stays a name, a label a label, a button a button. Keep a text only if it is plain wording that is just as true here, such as Work or Contact.
- Stay close to the length it allows. The design is made for it, and large type has little room.
- Shorter is fine. When they gave less than the sample has room for, say just that. Never fill the room with details that are only likely, such as what a class covers or how something is made.
- *Stars* mark words that stand out, and a new line is a line break. Use them where the sample does, and nowhere else. No other formatting.
- The photos are placeholders that the person replaces later. Name and describe their own work, never what might be in the photos.
- A link needs an address that was given. Put each address they gave on a link that has one in the sample, and say there where it leads, such as Instagram.
- Some links already have their address. Name the place in a word or a few, such as Instagram or Visit the shop, not by its address. Leave their link empty, and never leave one out.
- A fold is for something worth opening that is told nowhere else, such as a class they teach or how they work. Never for a link.
- Leave a text out when they gave nothing for it, such as a second product or a place. Texts that belong together, such as a title and its details, are left out together. Use a placeholder in square brackets only for what the page can't do without, such as a way to get in touch.
- Texts that are the same in the sample stay the same as each other, such as a name that comes back. The list says when one already has its new words.`;

/** Writes the words of the next section and puts it at the end of the page. */
export async function fillSection(
  job: Job,
  { site, prompt, brief, index, template }: { site: Site; prompt: string; brief: Brief; index: number; template: TemplateId },
): Promise<{ site: Site; model: string; isFallback: boolean }> {
  const design = templates[template];
  // Every address they gave gets its own place in a list of links, and one place stays open.
  const addresses = webLinks(prompt).slice(0, 12);
  const html = withLongerList(design.site.sections[index].html, addresses.length + 1);
  const texts = wordsIn(html);
  const places = new Map(listedLinks(html).flatMap((id, i) => (addresses[i] ? [[id, addresses[i]] as const] : [])));
  const section = brief.sections[index];
  const earlier = renamed(design, site);
  const list = texts.map(({ id, tag, words, link, fold, section: target }, i) => {
    const address = places.get(id);
    if (address) return `${i + 1}. link that has its address, ${address}, up to 30 characters: "[Where it leads]"`;
    const to = design.site.sections.findIndex(({ id }) => id === target);
    const kind = fold
      ? fold === "opens" ? "title of a fold, which opens to show the next text and isn't a link" : "text in the fold"
      : to >= 0 ? `link to the section ${brief.sections[to].name}`
      : link ? `link to ${link}` : /^h\d$/.test(tag) ? "heading" : "text";
    const now = earlier.get(words);
    return `${i + 1}. ${kind}, up to ${roomFor(words)} characters: ${JSON.stringify(words)}${now ? `, which is now ${JSON.stringify(now)}` : ""}`;
  });
  const request = [
    quote("request", prompt),
    `Page: ${site.info.title}\nAudience: ${brief.audience}\nDesign: ${design.direction}`,
    `Its sections: ${brief.sections.map(({ name }) => name).join(", ")}`,
    site.sections.length > 0 && `The words so far. Don't tell the same thing twice:\n${soFar(site)}`,
    `Now write the words of section ${index + 1} of ${brief.sections.length}, ${section.name}:\n${list.join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  const ask = (name: string, extra = "") =>
    generate({ job, name, tier: "fast", instructions, prompt: request + extra, schema: answer });
  const put = (written: Texts) => putWords(site, { design, html, places, index, brief, texts, written, prompt });

  const first = await ask("fill_section");
  const problems = problemsWith(texts, first.output.texts, design, prompt);
  if (problems.length === 0) return result(put(first.output.texts), first);
  try {
    const second = await ask(
      "repair_fill",
      `\n\nYour first try was:\n${JSON.stringify(first.output)}\n\nIt had these problems. Write all of the texts again without them:\n${problems.map((problem) => `- ${problem}`).join("\n")}`,
    );
    if (problemsWith(texts, second.output.texts, design, prompt).length <= problems.length) {
      return result(put(second.output.texts), second);
    }
  } catch (error) {
    // The first try can be used, without what was left of the sample.
    if (!(error instanceof AiError) || error.reason === "stopped") throw error;
  }
  return result(put(first.output.texts), first);
}

const result = (site: Site, { model, isFallback }: Answer<unknown>) => ({ site, model, isFallback });

/** What the sample's words became in the sections so far. */
function renamed(design: Template, site: Site): Map<string, string> {
  const found = new Map<string, string>();
  for (const [i, section] of site.sections.entries()) {
    const before = wordsIn(design.site.sections[i]?.html ?? "");
    const after = wordsIn(section.html);
    // Someone can have changed it by hand before they went on.
    if (before.length !== after.length) continue;
    before.forEach(({ words }, n) => {
      if (!found.has(words) && !after[n].words.startsWith("[")) found.set(words, after[n].words);
    });
  }
  return found;
}

/** The web addresses that are written out in a request, each once. */
function webLinks(prompt: string): string[] {
  const typed = prompt.match(/(?:https?:\/\/|www\.)[^\s<>"']+|(?<![\w@.-])(?:[a-z\d-]+\.)+[a-z]{2,}(?:\/[^\s<>"']+|(?![\w@-]|\.\w))/gi) ?? [];
  const links = typed.flatMap((text) => {
    const address = withoutEnd(text);
    const isSure = /^https?:|^www\.|\/./i.test(address) || isBareAddress(address);
    return (isSure && linkFromText(address)) || [];
  });
  return [...new Set(links)];
}

/** Without what ends the sentence or closes a bracket around it. Brackets of its own stay. */
function withoutEnd(address: string): string {
  const last = address.at(-1) ?? "";
  const open = { ")": "(", "]": "[" }[last];
  const isLoose = open !== undefined && address.split(last).length > address.split(open).length;
  return /[.,;:!?]/.test(last) || isLoose ? withoutEnd(address.slice(0, -1)) : address;
}

const endings =
  /\.(com|net|org|info|io|dev|app|ai|co|me|tv|cc|xyz|site|website|online|page|blog|shop|store|studio|design|art|photo|photos|photography|gallery|music|works|world|life|link|bio|agency|cafe|eu|uk|us|ca|au|nz|ie|in|de|at|ch|fr|es|pt|it|nl|be|dk|se|no|fi|is|pl|cz|br|mx|jp|kr|za)$/;
/** Names of software that look like an address. */
const software = /^((asp|vb|ado)\.net|socket\.io)$/;
/** Something like jonas.design. Names such as Node.js and Booking.com aren't meant as links. */
const isBareAddress = (text: string) => text === text.toLowerCase() && endings.test(text) && !software.test(text);

/** An address as people read it, such as instagram.com/mira. */
const shown = (address: string) => textFromLink(address).replace(/^https?:\/\/(www\.)?|\/$/g, "");

const roomFor = (words: string) => Math.ceil(words.replaceAll("*", "").length * 1.3) + 4;

const soFar = (site: Site) =>
  site.sections
    .filter(({ hidden }) => !hidden)
    .map(({ name, html }) => `${name}: ${wordsIn(html).map(({ words }) => JSON.stringify(words)).join(", ")}`)
    .join("\n");

const tidy = (words: string) => words.replace(/[^\S\n]+/g, " ").trim();
const same = (a: string, b: string) => a.replace(/[*\s]+/g, " ").trim().toLowerCase() === b.replace(/[*\s]+/g, " ").trim().toLowerCase();
const has = (text: string, fact: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escaped(fact)}(?![\\p{L}\\p{N}])`, "iu").test(text);

/** What a text still says about the sample, or null. The same fact can be true for this person too. */
function leftover(old: string, words: string, { facts }: Template, prompt: string): string | null {
  // Across the design's own line breaks and stars.
  const line = words.replace(/[*\s]+/g, " ");
  const fact = [...facts, "example.com"].find((fact) => has(line, fact) && !has(prompt, fact));
  if (fact) return fact;
  // Whole sentences, dates and prices are the sample's too, even with no name in them.
  const isTelling = old.split(/\s+/).length >= 4 || /\d/.test(old);
  return isTelling && same(old, words) && !prompt.toLowerCase().includes(line.toLowerCase()) ? line : null;
}

function problemsWith(texts: Words[], written: Texts, design: Template, prompt: string): string[] {
  const textAt = (i: number) => written.find(({ number }) => number === i + 1);
  return texts.flatMap(({ tag, words: old, link: oldLink, fold }, i) => {
    const text = textAt(i);
    if (!text) return [`Text ${i + 1} is missing.`];
    const words = tidy(text.words);
    if (!words) {
      if (tag === "h1") return [`Text ${i + 1} is the page's main heading and can't be left out.`];
      const opensText = fold === "opens" && texts[i + 1]?.fold === "in" && tidy(textAt(i + 1)?.words ?? "");
      return opensText ? [`Text ${i + 1} is the title of a fold with text in it. Write both or leave out both.`] : [];
    }
    const left = leftover(old, words, design, prompt);
    const problems = left ? [`Text ${i + 1} still has ${JSON.stringify(left)} from the sample.`] : [];
    if (/<\/?[a-z]/i.test(words)) problems.push(`Text ${i + 1} has HTML in it.`);
    if (oldLink && text.link.trim() && !givenLink(text.link, prompt)) {
      problems.push(`Text ${i + 1} links to an address that wasn't given. Leave link empty.`);
    }
    return problems;
  });
}

/** Where the name that people write for themselves comes in an address, such as github.com/mira. */
const profiles = new Map([
  ...[
    "github.com", "gitlab.com", "instagram.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "facebook.com", "threads.net",
    "threads.com", "dribbble.com", "behance.net", "medium.com", "pinterest.com", "codepen.io", "soundcloud.com", "vimeo.com", "twitch.tv",
  ].map((host) => [host, /^\/@?([^/]+)\/?$/] as const),
  ["linkedin.com", /^\/in\/([^/]+)\/?$/],
  ["etsy.com", /^\/shop\/([^/]+)\/?$/],
]);

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "GitHub: mayaok", "Instagram @mayaok" or "mayaok on GitHub", which people write as often as the whole address. */
function hasProfile(said: string, site: string, name: string): boolean {
  const [where, who] = [escaped(site), `@?${escaped(name)}(?![\\w-]|\\.\\w)`];
  return new RegExp(
    `(?<![\\w.@-])${where}(?:\\s*[^.,;:@\\n]{0,24}[:@]\\s*|\\s+(?:(?:is|as|name|username|handle)\\s+)?)${who}|(?<![\\w.-])${who}\\s+(?:on|at)\\s+${where}(?![\\w-]|\\.\\w)`,
  ).test(said);
}

/** Percent signs in an address don't have to mean anything. */
function decoded(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The link if the request has its address. An invented one could reach a stranger. */
function givenLink(typed: string, prompt: string): string | null {
  const link = linkFromText(typed);
  if (!link || link.startsWith("#")) return null;
  const url = new URL(link);
  const said = prompt.toLowerCase();
  if (url.protocol === "tel:") {
    const digits = url.pathname.replace(/\D/g, "");
    return digits.length > 5 && said.replace(/\D/g, "").includes(digits) ? link : null;
  }
  if (url.protocol === "mailto:") {
    const address = decoded(url.pathname);
    const given = said.match(/[^\s<>"(),;:/@]+@[^\s<>"'(),;:/?@]+/g) ?? [];
    if (!given.some((text) => text.replace(/^['*_]+|[.!*_]+$/g, "") === address.toLowerCase())) return null;
    // Of the rest only the subject stays. It could send a copy to someone else.
    const subject = url.searchParams.get("subject");
    return `mailto:${address.replace(/[%?#&]/g, encodeURIComponent)}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  }
  if (webLinks(prompt).includes(link)) return link;
  // A name before the host can make a link look like it leads somewhere else.
  if (url.username || url.password) return null;
  const host = url.host.replace(/^www\./, "");
  const whole = `${host}${url.pathname}${url.search}${url.hash}`.replace(/\/$/, "").toLowerCase();
  // All of it, and not as a part of a longer address.
  if (new RegExp(`(?<![\\w@.-])(?:www\\.)?${escaped(whole)}/?(?![\\w@/?#=&%-]|[.:]\\w)`).test(said)) return link;
  const name = profiles.get(host)?.exec(url.pathname)?.[1];
  return name && hasProfile(said, host.split(".")[0], decoded(name).toLowerCase()) ? link : null;
}

/** How much smaller large type has to be for these words to fit where the sample's did. */
function scaleFor(old: string, words: string, room = 12): number {
  const longest = Math.max(...words.replaceAll("*", "").split(/\s+/).map((word) => [...word].length));
  const byLength = Math.sqrt((2 * Math.max(old.length, 8)) / Math.max(words.length, 1));
  return Math.max(0.3, Math.min(1, room / longest, byLength));
}

function putWords(
  site: Site,
  { design, html, places, index, brief, texts, written, prompt }: {
    design: Template; html: string; places: ReadonlyMap<string, string>; index: number; brief: Brief; texts: Words[]; written: Texts; prompt: string;
  },
): Site {
  const { id, name } = brief.sections[index];
  const changes = new Map<string, NewWords>();
  for (const [i, old] of texts.entries()) {
    const text = written.find(({ number }) => number === i + 1);
    let words: string | null = tidy(text?.words ?? "");
    if (!words || leftover(old.words, words, design, prompt)) words = old.tag === "h1" ? site.info.title : null;
    const address = places.get(old.id);
    if (address) {
      changes.set(old.id, { words: !words || words.startsWith("[") ? shown(address) : words, link: address });
      continue;
    }
    const scale = words && growsWithScreen(html, old.id) ? scaleFor(old.words, words, design.room?.[old.words]) : 1;
    // A button to write to someone says so in words, and its address can be in either place.
    const link = old.link ? (givenLink(text?.link ?? "", prompt) ?? givenLink(words ?? "", prompt)) : null;
    changes.set(old.id, { words, link, scale });
  }

  const isHidden = (id: string) => site.sections.some((other) => other.id === id && other.hidden);
  const anchors = new Map(
    design.site.sections.map((old, i) => [old.id, isHidden(brief.sections[i].id) ? null : brief.sections[i].id]),
  );
  const isEmpty = [...changes.values()].every(({ words }) => words === null);
  if (isEmpty && texts.length > 0) {
    // Shown again, it's the design with room for words. Nothing in it is hidden on its own.
    for (const change of changes.values()) change.words = "[Your text]";
  }
  try {
    const next = insertSection(site, { id, name, html: withWords(html, changes, anchors) }).site;
    return isEmpty ? withoutSection(next, id) : next;
  } catch (error) {
    if (error instanceof SiteError) throw new AiError("unusable");
    throw error;
  }
}

/** Hides a section that got no words, and the links to it. */
function withoutSection(site: Site, id: string): Site {
  let next = setSectionHidden(site, id, true).site;
  for (const section of next.sections) {
    if (section.hidden || !section.html.includes(`href="#${id}"`)) continue;
    next = replaceSection(next, section.id, { html: withWords(section.html, new Map(), new Map([[id, null]])) }).site;
  }
  return next;
}
