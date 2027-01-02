import type { Change } from "../change";
import type { Site } from "../types";
import { landing } from "./landing";
import { links } from "./links";
import type { TemplateId } from "./list";
import { portfolio } from "./portfolio";

export type Template = {
  site: Site;
  /** The idea behind the design, for the AI that puts someone's own words in it. */
  direction: string;
  /** Names, places and products of the sample. None of them may be left once the AI has filled it. */
  facts: string[];
  /** How many letters fit on a line where that is few, by the sample's own words there. */
  room?: Record<string, number>;
};

/** A template is ours, so the filter has nothing to take out. If it does, the template is wrong. */
const whole = ({ site, removed }: Change): Site => {
  if (removed.length) throw new Error(`The filter takes this out of a template: ${removed.join(", ")}`);
  return site;
};

export const templates: Record<TemplateId, Template> = {
  portfolio: {
    site: whole(portfolio),
    direction:
      "A gallery before it is a page. Full-screen black and white photographs to switch between, a name in huge thin serif type across them, then a few works, one sentence that sounds like the person, and an orange band with the address. Few words, each one large.",
    facts: ["Elena", "Voss", "EV", "Copenhagen", "Denmark", "Architectural", "Concrete rhythm", "Glass and sky", "A quiet room"],
    room: { "Elena *Voss*": 6, "elena@example.com": 18 },
  },
  landing: {
    site: whole(landing),
    direction:
      "Warm blocks of color, fat friendly headlines and a product drawn as a bag that changes when its other version is picked. It reads like a small shop talking: short, concrete and a little playful.",
    facts: ["Daybreak", "Early Light", "Slow Sunday", "Bristol", "Colombia", "Ethiopia", "Milk chocolate", "Apricot", "£12", "£14", "£24", "250g", "250 g"],
    room: { "Give the\nmorning\n*a minute.*": 9, "daybreak.": 9, "£12": 4, "£14": 4 },
  },
  links: {
    site: whole(links),
    direction:
      "One sheet of paper torn off a pad, with prints to flip through, a handful of links and a short journal entry. Personal and unhurried, as if written on the road.",
    facts: ["Field Notes", "Mira", "Sen", "Skye", "Scotland", "35mm", "ISO 400", "First light", "Red rock road", "Beyond the pines", "06:12", "16:48", "11:40", "40mm"],
    room: { "Mira *Sen*": 8 },
  },
};
