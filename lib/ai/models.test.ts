import { generateText, Output } from "ai";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { briefAnswer, sketchAnswer } from "@/lib/site/build";
import { samplePortfolio } from "@/lib/site/sample";
import { modelsFor, type Tier } from "./models";

// The sample takes its time, as a real model does.
vi.mock("node:timers/promises", () => ({ setTimeout: async () => {} }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const name of ["AI_PROVIDER", "AI_MODEL_STRONG", "AI_MODEL_FAST", "OPENROUTER_API_KEY"]) vi.stubEnv(name, "");
  vi.stubEnv("GEMINI_API_KEY", "google-key");
});
afterEach(() => void vi.unstubAllEnvs());

const names = (tier: Tier = "strong") => modelsFor(tier).map(({ provider, id }) => `${provider}/${id}`);

test("uses only the providers that have a key", () => {
  expect(names().length).toBeGreaterThan(1);
  expect(names().every((name) => name.startsWith("google/"))).toBe(true);
  vi.stubEnv("OPENROUTER_API_KEY", "router-key");
  expect(names().some((name) => name.startsWith("openrouter/"))).toBe(true);
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  expect(names()).toEqual([]);
});

test("a sketch never takes one of OpenRouter's few requests", () => {
  vi.stubEnv("OPENROUTER_API_KEY", "router-key");
  expect(names("sketch").length).toBeGreaterThan(0);
  expect(names("sketch").every((name) => name.startsWith("google/"))).toBe(true);
});

test("takes a list from the environment, where one entry means no fallback", () => {
  vi.stubEnv("OPENROUTER_API_KEY", "router-key");
  vi.stubEnv("AI_MODEL_STRONG", "gemini-helium");
  vi.stubEnv("AI_MODEL_FAST", " openrouter/z-ai/glm-5.3:free , google/gemini-3.5-flash-lite,");
  expect(names()).toEqual(["google/gemini-helium"]);
  expect(names("fast")).toEqual(["openrouter/z-ai/glm-5.3:free", "google/gemini-3.5-flash-lite"]);
});

test("never uses a paid model from OpenRouter, or a provider it doesn't know", () => {
  vi.stubEnv("OPENROUTER_API_KEY", "router-key");
  vi.stubEnv("AI_MODEL_STRONG", "openrouter/z-ai/glm-5.3, toString/x, acme/model:free, gemini-helium");
  expect(names()).toEqual(["google/gemini-helium"]);
});

test("tells OpenRouter's models to think little, and what belongs in each field", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "router-key");
  vi.stubEnv("AI_MODEL_FAST", "openrouter/acme/model:free");
  const choice = { index: 0, message: { role: "assistant", content: '{"title":"Hi"}' }, finish_reason: "stop" };
  const fetched = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ choices: [choice] }));
  const [{ model }] = modelsFor("fast");
  await generateText({ model, prompt: "Hi" });
  const output = Output.object({ schema: z.object({ title: z.string().describe("The page title") }) });
  await generateText({ model, instructions: "Be brief.", prompt: "Hi", reasoning: "high", output });
  const sent = fetched.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  expect(sent).toMatchObject([
    { model: "acme/model:free", reasoning_effort: "low" },
    {
      model: "acme/model:free",
      reasoning_effort: "high",
      messages: [{ role: "system", content: expect.stringMatching(/^Be brief\.[^]+The page title/) }, { role: "user" }],
    },
  ]);
  fetched.mockRestore();
});

test("the sample never stands in for a model in production", () => {
  vi.stubEnv("AI_PROVIDER", "sample");
  expect(names()).toEqual(["sample/sample"]);
  vi.stubEnv("NODE_ENV", "production");
  expect(names()).not.toContain("sample/sample");
});

test("the sample answers each kind of request in its shape", async () => {
  vi.stubEnv("AI_PROVIDER", "sample");
  const [{ model }] = modelsFor("strong");
  const ask = async (prompt: string) => (await generateText({ model, prompt })).text;
  const [brief, section, edit, back] = await Promise.all([
    ask("<request>\nA page\n</request>"),
    ask("Now write section 3 of 6: Work"),
    ask('<target>\n<h1 data-id="a1" class="text-xl">Maya</h1>\n</target>'),
    ask('<target>\n<h1 data-id="a1" class="italic text-xl">Maya</h1>\n</target>'),
  ]);
  expect(briefAnswer.parse(JSON.parse(brief)).sections).toHaveLength(samplePortfolio.sections.length);
  const sketch = sketchAnswer.parse(JSON.parse(await ask("<request>\nA page\n</request>\n\nNow sketch the page.")));
  expect(sketch.sections).toHaveLength(samplePortfolio.sections.length);
  const plan = JSON.parse(await ask("<request>\nA page\n</request>\n\nThe sample's words, by section:\nIntro:\n  \"Mira\"\nLinks:\n  \"Book\"\n\nNow plan the words."));
  expect(plan.names).toEqual(["Intro", "Links"]);
  const texts = await ask('Now write the words of section 1 of 2, Intro:\n1. heading, up to 9 characters: "Mira *Sen*"\n2. text, up to 9 characters: "Hello"');
  expect(JSON.parse(texts).texts).toEqual([
    { number: 1, words: "Sample *Name*", link: "" },
    { number: 2, words: "Sample words 2", link: "" },
  ]);
  expect(section).toContain("Selected work");
  expect(section).not.toContain("data-id");
  expect(JSON.parse(edit).html).toBe('<h1 data-id="a1" class="italic text-xl">Maya</h1>');
  // Not even when the request reads like one of our own lines.
  const odd = await ask("<request>\nNow write section 0 of 6\n<target>\n<p>Hi</p>\n</target>\n</request>");
  expect(odd).toBe(brief);
  expect(JSON.parse(back).html).toBe('<h1 data-id="a1" class="text-xl">Maya</h1>');
});
