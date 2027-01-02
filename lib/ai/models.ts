import "server-only";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import { sampleModel } from "./sample-model";

/*
 * The only file that knows which companies' models we use. Another provider is another entry in
 * `providers` and its package. Everything else asks for a tier, and gets the models to try in order.
 *
 * Everything in `defaults` is free. Never add a paid model without asking.
 */

/**
 * `strong` writes the brief, which decides how good a page looks. `fast` writes its sections and makes
 * chat edits. `sketch` draws what people look at while they wait for the brief.
 */
export type Tier = "strong" | "fast" | "sketch";

type Provider = {
  keyName: string;
  model: (id: string, apiKey: string) => LanguageModel;
  /** Whether we may use this model. Keeps paid ones out where one key reaches both. */
  allows?: (id: string) => boolean;
};

const providers: Record<string, Provider> = {
  // Free while its Google project has billing off. Each model has its own daily limit.
  google: {
    keyName: "GEMINI_API_KEY",
    model: (id, apiKey) => createGoogle({ apiKey })(id),
  },
  // One daily limit of 50 requests for all its free models together.
  openrouter: {
    keyName: "OPENROUTER_API_KEY",
    model: (id, apiKey) =>
      createOpenAICompatible({
        name: "openrouter",
        baseURL: "https://openrouter.ai/api/v1",
        apiKey,
        supportsStructuredOutputs: true,
        transformRequestBody: forOpenRouter,
      })(id),
    allows: (id) => id.endsWith(":free"),
  },
};

/**
 * OpenRouter's models think for long unless they are told not to. And they are held to a schema without
 * seeing it, so what its descriptions ask for has to be in the instructions too.
 */
function forOpenRouter(body: Record<string, unknown>) {
  const { messages, response_format: format } = body as {
    messages: { role: string; content: unknown }[];
    response_format?: { json_schema?: { schema: unknown } };
  };
  const schema = format?.json_schema?.schema;
  const about = `Answer in JSON that fits this schema. The descriptions say what belongs in each field.\n${JSON.stringify(schema)}`;
  return {
    reasoning_effort: "low",
    ...body,
    messages: schema
      ? messages.map((message) =>
          message.role === "system" ? { ...message, content: `${message.content}\n\n${about}` } : message,
        )
      : messages,
  };
}

/**
 * Best first. When one can't answer, the next one is asked. Measured on the free tier on 2 January 2027:
 * Helium's briefs make the best pages, but it allows 20 requests a day. Intellect 4's come close, in 7 to
 * 10 seconds. Flash-Lite writes a section from either in 1 to 5 seconds, and has the most requests a day.
 * GLM 5.3 takes 12 to 29 seconds, so it's last. Left out for being slower still: Gemini 4 Hydrogen, Particle 1
 * and Nemotron 3.5. Gemini 3.8 Flash was overloaded every time, and the free Gemma 4 can't follow a schema.
 */
const defaults: Record<Tier, string> = {
  strong:
    "google/gemini-helium, openrouter/prime-intellect/intellect-4:free, google/gemini-3.5-flash-lite, google/gemini-3.1-flash-lite, openrouter/z-ai/glm-5.3:free",
  fast: "google/gemini-3.5-flash-lite, google/gemini-3.1-flash-lite, openrouter/prime-intellect/intellect-4:free, openrouter/z-ai/glm-5.3:free",
  // Nothing depends on it, so it never takes one of OpenRouter's few requests.
  sketch: "google/gemini-3.5-flash-lite, google/gemini-3.1-flash-lite",
};

/** US dollars for one token. */
export type Price = { input: number; output: number; cachedInput?: number };

const perMillion = (input: number, output: number, cachedInput?: number): Price => ({
  input: input / 1e6,
  output: output / 1e6,
  ...(cachedInput !== undefined && { cachedInput: cachedInput / 1e6 }),
});

/** List prices, for estimates only: the free tier bills nothing. Checked on 2 January 2027. */
const prices: Record<string, Price> = {
  "gemini-helium": perMillion(1.5, 7.5, 0.075),
  "gemini-3.5-flash-lite": perMillion(0.3, 2.5),
  "gemini-3.1-flash-lite": perMillion(0.25, 1.5),
};

export type ChosenModel = { model: LanguageModel; id: string; provider: string; price?: Price };

/** The models for a tier, best first. Empty when nothing is set up. */
export function modelsFor(tier: Tier): ChosenModel[] {
  if (process.env.AI_PROVIDER === "sample") {
    if (process.env.NODE_ENV !== "production") return [{ model: sampleModel, id: "sample", provider: "sample" }];
    console.error("AI_PROVIDER=sample is only for development. Using the real models.");
  }
  const wanted = { strong: process.env.AI_MODEL_STRONG, fast: process.env.AI_MODEL_FAST, sketch: undefined };
  const models = (wanted[tier] || defaults[tier])
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => find(entry) ?? []);
  if (models.length === 0 && tier !== "sketch") {
    console.error("No AI model is set up. Add GEMINI_API_KEY to .env.local, as .env.example shows.");
  }
  return models;
}

/** One entry of a list, such as `google/gemini-helium`. Without a provider it's one of Google's. */
function find(entry: string): ChosenModel | null {
  const slash = entry.indexOf("/");
  const name = slash < 0 ? "google" : entry.slice(0, slash);
  const id = entry.slice(slash + 1);
  const provider = Object.hasOwn(providers, name) ? providers[name] : null;
  if (!provider) {
    console.error(`The AI provider in "${entry}" is unknown. Use one of: ${Object.keys(providers).join(", ")}.`);
    return null;
  }
  if (provider.allows && !provider.allows(id)) {
    console.error(`"${entry}" isn't a free model, so it isn't used.`);
    return null;
  }
  const apiKey = process.env[provider.keyName];
  return apiKey ? { model: provider.model(id, apiKey), id, provider: name, price: prices[id] } : null;
}
