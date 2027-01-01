import { expect, test } from "vitest";
import { timeAgo } from "./time-ago";

const now = new Date("2026-03-10T12:00:00Z");

test.each([
  [-5, "just now"],
  [59, "just now"],
  [60, "1 minute ago"],
  [59 * 60, "59 minutes ago"],
  [3600, "1 hour ago"],
  [47 * 3600, "1 day ago"],
  [8 * 24 * 3600, "1 week ago"],
  [400 * 24 * 3600, "1 year ago"],
])("%d seconds: %s", (seconds, words) => {
  expect(timeAgo(new Date(now.getTime() - seconds * 1000), now)).toBe(words);
});
