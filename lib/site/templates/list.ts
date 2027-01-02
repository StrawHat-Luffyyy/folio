/* What a template is called, for anything that only offers them. The pages are in index.ts. */

export const templateIds = ["portfolio", "landing", "links"] as const;
export type TemplateId = (typeof templateIds)[number];

/** Also for what comes from a browser, an address or storage. */
export const isTemplateId = (id: unknown): id is TemplateId => templateIds.includes(id as TemplateId);

export const templateList: Record<TemplateId, { category: string; name: string; about: string; prompt: string }> = {
  portfolio: {
    category: "Portfolio",
    name: "Elena Voss",
    about: "Full-screen photographs to switch between, under a name in huge, thin type.",
    prompt: "Who you are, what you make, and a few projects to show",
  },
  landing: {
    category: "Landing page",
    name: "Daybreak",
    about: "Warm blocks of color and a product you can flip between two versions.",
    prompt: "What you sell, who it’s for, and two things to put on show",
  },
  links: {
    category: "Link page",
    name: "Field Notes",
    about: "One perforated sheet with your links, a short journal and prints to flip through.",
    prompt: "Who you are, your links, and something you did lately",
  },
};
