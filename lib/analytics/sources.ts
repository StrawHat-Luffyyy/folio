/*
 * Names where a visitor came from. The tag in a shared link knows best, because apps and email often
 * leave out the page a visitor was on.
 */

const known: { name: string; tags: string[]; hosts: string[] }[] = [
  { name: "LinkedIn", tags: ["linkedin"], hosts: ["linkedin.com", "lnkd.in", "com.linkedin.android"] },
  { name: "GitHub", tags: ["github"], hosts: ["github.com"] },
  { name: "Instagram", tags: ["instagram", "ig"], hosts: ["instagram.com"] },
  { name: "Resume", tags: ["resume", "cv"], hosts: [] },
  { name: "X", tags: ["x", "twitter"], hosts: ["x.com", "twitter.com", "t.co"] },
  { name: "Facebook", tags: ["facebook", "fb"], hosts: ["facebook.com", "fb.com"] },
  { name: "Reddit", tags: ["reddit"], hosts: ["reddit.com", "com.reddit.frontpage"] },
  { name: "YouTube", tags: ["youtube"], hosts: ["youtube.com", "youtu.be"] },
  { name: "Gmail", tags: ["gmail"], hosts: ["mail.google.com", "com.google.android.gm"] },
  { name: "Google", tags: ["google"], hosts: ["com.google.android.googlequicksearchbox"] },
  { name: "Bing", tags: ["bing"], hosts: ["bing.com"] },
  { name: "DuckDuckGo", tags: ["duckduckgo"], hosts: ["duckduckgo.com"] },
];

const isAt = (host: string, of: string) => host === of || host.endsWith(`.${of}`);

/** `tag` and `host` as `cleanTag` and `cleanHost` leave them. */
export function sourceName(tag: string | null, host: string | null): string {
  if (tag) return known.find(({ tags }) => tags.includes(tag))?.name ?? tag;
  if (!host) return "Direct";
  const match = known.find(({ hosts }) => hosts.some((of) => isAt(host, of)));
  if (match) return match.name;
  // Google has an address for nearly every country.
  return /^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) ? "Google" : host.replace(/^www\./, "");
}

/** A `utm_source` as we keep it, or null if it can't be one. It ends up on the owner's screen. */
export function cleanTag(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const tag = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{0,39}$/.test(tag) ? tag : null;
}

/** The host a visitor came from, or null if there is none or it's ours. */
export function cleanHost(value: unknown, own: string | null): string | null {
  if (typeof value !== "string") return null;
  const host = value.toLowerCase();
  if (host.length > 100 || host === own) return null;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}
