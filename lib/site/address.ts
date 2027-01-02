import { sitePath } from "./slug";

const origin = process.env.NEXT_PUBLIC_APP_URL ?? "";

/** What comes before the name, such as `folio.example/s/`. */
export const addressStart = `${origin.replace(/^https?:\/\//, "")}${sitePath("")}`;

/** A published site's full address. */
export const siteUrl = (slug: string) => origin + sitePath(slug);

/** The places we make a link for. Each link says where it was put, so that its views can be told apart. */
export const places = {
  linkedin: { name: "LinkedIn", tip: "Add it to the Featured section of your LinkedIn profile, or post it." },
  github: { name: "GitHub", tip: "Add it to your GitHub profile README and the website field." },
  instagram: { name: "Instagram", tip: "Put it in your bio, where people look for it." },
  resume: { name: "Resume", tip: "Add it to your resume header, next to your email." },
} as const;
export type Place = keyof typeof places;

export const taggedUrl = (slug: string, place: Place) => `${siteUrl(slug)}?utm_source=${place}`;
