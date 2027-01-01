import "server-only";
import { createGoogle } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

/*
 * The only file that knows which company's models we use. Another provider is another entry in
 * `providers` and its package. Everything else asks for a tier.
 */

/** `strong` designs first drafts. `fast` makes chat edits. */
export type Tier = "strong" | "fast";

type Provider = {
  keyName: string;
  defaults: Record<Tier, string>;
  model: (id: string, apiKey: string) => LanguageModel;
};

const providers: Record<string, Provider> = {
  google: {
    keyName: "GEMINI_API_KEY",
    defaults: { strong: "gemini-helium", fast: "gemini-3.5-flash-lite" },
    model: (id, apiKey) => createGoogle({ apiKey })(id),
  },
};

/** US dollars for one token. */
export type Price = { input: number; output: number; cachedInput?: number };

const perMillion = (input: number, output: number, cachedInput?: number): Price => ({
  input: input / 1e6,
  output: output / 1e6,
  ...(cachedInput !== undefined && { cachedInput: cachedInput / 1e6 }),
});

/** List prices, for estimates only: the free tier bills nothing. Checked on 1 January 2027. */
const prices: Record<string, Price> = {
  "gemini-helium": perMillion(1.5, 7.5, 0.075),
  "gemini-4-hydrogen": perMillion(1.5, 7.5, 0.075),
  "gemini-3.5-flash-lite": perMillion(0.3, 2.5),
};

export type ChosenModel = { model: LanguageModel; id: string; provider: string; price?: Price };

/** The model for a tier, or null when the key or the provider isn't set up. */
export function chooseModel(tier: Tier): ChosenModel | null {
  const name = process.env.AI_PROVIDER || "google";
  const provider = Object.hasOwn(providers, name) ? providers[name] : null;
  const apiKey = provider && process.env[provider.keyName];
  if (!provider || !apiKey) {
    console.error(
      provider
        ? `${provider.keyName} is missing. Add it to .env.local, as .env.example shows.`
        : `AI_PROVIDER "${name}" is unknown. Use one of: ${Object.keys(providers).join(", ")}.`,
    );
    return null;
  }
  const chosen = tier === "strong" ? process.env.AI_MODEL_STRONG : process.env.AI_MODEL_FAST;
  const id = chosen || provider.defaults[tier];
  return { model: provider.model(id, apiKey), id, provider: name, price: prices[id] };
}
