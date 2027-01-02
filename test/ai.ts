import { APICallError } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { vi } from "vitest";

/*
 * A model that answers what a test tells it to, and a PostHog that keeps what it is sent. Use with:
 *   vi.mock("@/lib/ai/models", async () => (await import("@/test/ai")).models);
 *   vi.mock("posthog-node", async () => (await import("@/test/ai")).posthog);
 */

process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN = "test";
process.env.NEXT_PUBLIC_POSTHOG_HOST = "http://localhost:1";

/** Text, an error to throw, an early end, or something that takes until it is aborted. */
export type Answer = string | Error | { text: string; finish: "length" | "content-filter" } | "hang";

const state = { answers: [] as (Answer | Promise<Answer>)[], tiers: [] as string[], sent: [] as Sent[], sketch: undefined as Answer | undefined, ready: true, others: [] as string[], held: Promise.resolve() };
type Sent = { event: string; distinctId: string; properties: Record<string, unknown> };

const modelWith = (next: () => Answer | Promise<Answer> | undefined) => new MockLanguageModelV4({
  doGenerate: async ({ abortSignal }) => {
    const answer = await next();
    if (answer === undefined) throw new Error("The test gave no answer for this call.");
    if (answer instanceof Error) throw answer;
    if (answer === "hang") {
      return new Promise((_, reject) =>
        abortSignal?.addEventListener("abort", () => reject(abortSignal.reason), { once: true }),
      );
    }
    const { text, finish } = typeof answer === "string" ? { text: answer, finish: "stop" as const } : answer;
    return {
      content: [{ type: "text", text }],
      finishReason: { unified: finish, raw: undefined },
      usage: {
        inputTokens: { total: 1000, noCache: 900, cacheRead: 100, cacheWrite: undefined },
        outputTokens: { total: 200, text: 150, reasoning: 50 },
      },
      warnings: [],
    };
  },
});
const model = modelWith(() => state.answers.shift());
const sketcher = modelWith(() => state.sketch);

export const models = {
  modelsFor(tier: string) {
    if (tier === "sketch") return state.sketch ? [{ model: sketcher, id: "test-sketch", provider: "test" }] : [];
    state.tiers.push(tier);
    const ids = [`test-${tier}`, ...state.others];
    return state.ready ? ids.map((id) => ({ model, id, provider: "test", price: { input: 1e-6, output: 2e-6 } })) : [];
  },
};

export const posthog = {
  PostHog: class {
    captureImmediate = async (event: Sent) => void state.sent.push(event);
    captureAiImmediate = async (event: Sent) => {
      state.sent.push(event);
      await state.held;
    };
    captureExceptionImmediate = async (error: unknown) =>
      void state.sent.push({ event: "$exception", distinctId: "", properties: { error } });
  },
};

export const ai = {
  /** What the next calls get, in order. A promise is an answer that comes later. */
  answer: (...answers: (Answer | Promise<Answer>)[]) => void state.answers.push(...answers),
  /** What a build's sketch is. Without this there is none. */
  sketch: (answer: Answer) => void (state.sketch = answer),
  /** More models to turn to after the first. None unless a test adds them. */
  addModels: (...ids: string[]) => void state.others.push(...ids),
  /** Traces don't arrive before this does. */
  holdTraces: (until: Promise<void>) => void (state.held = until),
  setReady: (ready: boolean) => void (state.ready = ready),
  get calls() {
    return model.doGenerateCalls.map(({ prompt }) => JSON.stringify(prompt));
  },
  get tiers() {
    return state.tiers;
  },
  get left() {
    return state.answers.length;
  },
  sent: (event: string) => state.sent.filter((item) => item.event === event),
  get everythingSent() {
    return JSON.stringify(state.sent);
  },
  reset() {
    Object.assign(state, { answers: [], tiers: [], sent: [], sketch: undefined, ready: true, others: [], held: Promise.resolve() });
    model.doGenerateCalls.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
  },
};

/** An answer like the ones Google's API refuses a request with. */
export const refusal = (statusCode: number, body: unknown = {}) =>
  new APICallError({
    message: "secret provider details",
    url: "https://example.com",
    requestBodyValues: {},
    statusCode,
    responseBody: JSON.stringify(body),
  });
