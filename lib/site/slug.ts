/*
 * The name a site gets in its address, /s/your-name. The browser and the server both check it, and
 * the database makes sure that only one site has it.
 */

const MIN = 3;
export const MAX_SLUG = 30;
const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** `view` is where the counter on published pages reports to. The others could pass for us or for a page of ours. */
const RESERVED = new Set(
  (
    "view folio admin administrator root system official staff team security support help contact about " +
    "www app api blog docs status mail email account accounts billing payment payments pricing settings " +
    "dashboard editor login logout signin sign-in signup sign-up register password verify auth new templates " +
    "legal terms privacy abuse null undefined"
  ).split(" "),
);

export const slugProblems = {
  short: `Use at least ${MIN} letters or numbers.`,
  long: `Use up to ${MAX_SLUG} letters, numbers or hyphens.`,
  letters: "Use lowercase letters, numbers and hyphens, with a letter or number at both ends.",
  reserved: "That name is reserved. Try another.",
  taken: "That name is taken. Try another.",
} as const;

/** What is wrong with a name, or null if it can be an address. Whether it is taken only the database knows. */
export function slugProblem(slug: unknown): string | null {
  if (typeof slug !== "string" || slug.length < MIN) return slugProblems.short;
  if (slug.length > MAX_SLUG) return slugProblems.long;
  if (!SLUG.test(slug)) return slugProblems.letters;
  return RESERVED.has(slug) ? slugProblems.reserved : null;
}

/** Turns what is being typed into what an address can hold. A hyphen at the end may still get a letter after it. */
export const typedSlug = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/^-+/, "")
    .slice(0, MAX_SLUG);

/** A name to start from, such as `maya-okafor` for "Maya Okafor". Empty if the title gives none. */
export function suggestSlug(title: string): string {
  const slug = typedSlug(title.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")).replace(/-+$/, "");
  return slugProblem(slug) ? "" : slug;
}

/** Where a published site is, from the root of the app. */
export const sitePath = (slug: string) => `/s/${slug}`;
