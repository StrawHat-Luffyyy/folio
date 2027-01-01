const units = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
] as const;

const words = new Intl.RelativeTimeFormat("en", { numeric: "always" });

/** Such as "5 minutes ago". It needs no time zone, so the server can write it. */
export function timeAgo(date: Date, now: Date): string {
  const seconds = (now.getTime() - date.getTime()) / 1000;
  const [unit, size] = units.find(([, size]) => seconds >= size) ?? [];
  return unit && size ? words.format(-Math.floor(seconds / size), unit) : "just now";
}
