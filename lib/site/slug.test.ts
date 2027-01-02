import { describe, expect, test } from "vitest";
import { slugProblem, slugProblems, suggestSlug, typedSlug } from "./slug";

describe("a site's address", () => {
  test.each(["maya", "m4y", "maya-okafor", "123", "a--b", "a".repeat(30)])("%s is fine", (slug) => {
    expect(slugProblem(slug)).toBeNull();
  });

  test.each([
    ["", slugProblems.short],
    ["ab", slugProblems.short],
    ["a".repeat(31), slugProblems.long],
    ["Maya", slugProblems.letters],
    ["maya okafor", slugProblems.letters],
    ["-maya", slugProblems.letters],
    ["maya-", slugProblems.letters],
    ["---", slugProblems.letters],
    ["maya/x", slugProblems.letters],
    ["maya\n", slugProblems.letters],
    ["../x", slugProblems.letters],
    ["mäya", slugProblems.letters],
    ["view", slugProblems.reserved],
    ["admin", slugProblems.reserved],
    [null, slugProblems.short],
    [["maya"], slugProblems.short],
  ])("%j is refused", (slug, problem) => {
    expect(slugProblem(slug)).toBe(problem);
  });

  test.each([
    ["Maya Okafor", "maya-okafor"],
    ["  José Núñez · Designer", "jose-nunez-designer"],
    ["Maya's shop", "maya-s-shop"],
    ["An extremely long title for a page", "an-extremely-long-title-for-a"],
    ["山田", ""],
    ["Hi", ""],
    ["Admin", ""],
  ])("%s suggests %j", (title, slug) => {
    expect(suggestSlug(title)).toBe(slug);
  });

  test("typing keeps what an address can hold", () => {
    expect(typedSlug("My Site-")).toBe("my-site-");
    expect(typedSlug("-É!a_b")).toBe("ea-b");
  });
});
