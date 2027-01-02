import "server-only";
import { briefAnswer, type Brief, type BriefAnswer } from "@/lib/site/build";
import { insertSection, setPageInfo, setTheme } from "@/lib/site/change";
import { contrast, fonts, pairingIds, pairings, readableOn, type PairingId } from "@/lib/site/theme";
import type { Site, Theme } from "@/lib/site/types";
import { generate, type Job } from "./generate";
import { contentRules, quote, taste } from "./rules";

function describePairing(id: PairingId): string {
  const { heading, body, suits } = pairings[id];
  const families = heading === body ? fonts[heading].family : `${fonts[heading].family} with ${fonts[body].family}`;
  return `  - ${id}: ${families}. For ${suits}.`;
}

const instructions = `You are the art director of Folio, which makes one-page websites. Read a request and write the design brief a designer will follow to build the page, one section at a time.

${contentRules}

${taste}

The brief:
- The first section is the opening. It carries the name or the offer in very large type, and a small menu when the page has enough to jump to. The last one closes the page with a way to get in touch, if one was given.
- Choose 4 to 8 sections, only ones the request has something to say in. A link page needs few.
- Give each fact a home in exactly one section.
- Choose colors for this subject. paper is a light color and ink a dark one, far apart. Avoid the obvious choices: purple or blue on white, cream with terracotta, black with neon green.
- Fonts: the pairing sets the voice more than anything else. Choose the one whose character fits this subject best, as listed below, and not simply the safest. modern is only for subjects that really are neutral.
${pairingIds.map(describePairing).join("\n")}`;

export const askForBrief = (job: Job, prompt: string) =>
  generate({
    job,
    name: "build_brief",
    tier: "strong",
    instructions,
    prompt: quote("request", prompt),
    schema: briefAnswer,
  });

/** Models mix up paper and ink, or pick ones too close to read. */
export function readableTheme(theme: BriefAnswer["theme"]): Theme {
  const { accent, mode, fonts, corners } = theme;
  const [ink, paper] = contrast(theme.ink, "#ffffff") > contrast(theme.paper, "#ffffff")
    ? [theme.ink, theme.paper]
    : [theme.paper, theme.ink];
  const page = mode === "dark" ? ink : paper;
  const isReadable = contrast(ink, paper) >= 7;
  const colors = isReadable
    ? { paper, ink, accent }
    : mode === "dark"
      ? { paper: readableOn(page), ink, accent }
      : { paper, ink: readableOn(page), accent };
  return { colors, mode, fonts, corners };
}

/** Gives the page its look and its title, and the sections to come the ids they will have. */
export function applyBrief(site: Site, answer: BriefAnswer): { site: Site; brief: Brief } {
  const { theme, title, description, audience, direction } = answer;
  const next = setPageInfo(setTheme(site, readableTheme(theme)).site, { title, description }).site;

  // Trying the names in order gives the ids they will get, so a menu can link to them now.
  let trial = next;
  const sections = answer.sections.map((section) => {
    trial = insertSection(trial, { name: section.name, html: "<p>…</p>" }).site;
    return { id: trial.sections[trial.sections.length - 1].id, ...section };
  });
  return { site: next, brief: { audience, direction, sections } };
}
