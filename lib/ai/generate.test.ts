import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { ai, refusal } from "@/test/ai";
import { AiError, generate, timeLimit } from "./generate";

vi.mock("./models", async () => (await import("@/test/ai")).models);
vi.mock("posthog-node", async () => (await import("@/test/ai")).posthog);

const job = { userId: "user_maya", siteId: "site", requestId: "request" };
const ask = (more: { signal?: AbortSignal; timeoutMs?: number } = {}) =>
  generate({
    job: { ...job, signal: more.signal },
    name: "build_section",
    tier: "strong",
    instructions: "Private instructions",
    prompt: "Private prompt",
    timeoutMs: more.timeoutMs,
  });

/** Runs it with the waits skipped, and gives the reason it failed or its text. */
async function outcome(answer: Promise<{ output: string }>) {
  const settled = answer.then(
    ({ output }) => output,
    (error) => (error instanceof AiError ? error.reason : Promise.reject(error)),
  );
  await vi.advanceTimersByTimeAsync(120_000);
  return settled;
}

beforeEach(() => {
  ai.reset();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => void vi.useRealTimers());

const minute = { error: { details: [{ quotaId: "RequestsPerMinutePerProject" }, { retryDelay: "12s" }] } };
const long = { error: { details: [{ retryDelay: "55s" }] } };
const day = { error: { details: [{ quotaId: "GenerateRequestsPerDayPerProject-FreeTier" }, { retryDelay: "3s" }] } };

test("traces a call with its tokens, time and price, and none of the text", async () => {
  ai.answer("Private answer");
  expect(await outcome(ask())).toBe("Private answer");
  expect(ai.sent("$ai_generation")).toMatchObject([
    {
      distinctId: "user_maya",
      properties: {
        site_id: "site",
        $ai_trace_id: "request",
        $ai_span_name: "build_section",
        $ai_model: "test-strong",
        $ai_provider: "test",
        $ai_input_tokens: 1000,
        $ai_output_tokens: 200,
        $ai_reasoning_tokens: 50,
        $ai_cache_read_input_tokens: 100,
        $ai_input_token_price: 1e-6,
        $ai_output_token_price: 2e-6,
        $ai_latency: expect.any(Number),
        $ai_is_error: false,
      },
    },
  ]);
  expect(ai.everythingSent).not.toContain("Private");
});

test.each([
  ["a short rate limit", refusal(429, minute)],
  ["a server error", refusal(500)],
  ["an overloaded model", refusal(503)],
])("tries again after %s, and traces both calls", async (_what, problem) => {
  ai.answer(problem, "Hello");
  expect(await outcome(ask())).toBe("Hello");
  expect(ai.sent("$ai_generation").map(({ properties }) => properties.$ai_is_error)).toEqual([true, false]);
  expect(ai.everythingSent).not.toContain("secret");
});

test("waits as long as the provider asks", async () => {
  ai.answer(refusal(429, minute), "Hello");
  const answer = ask();
  await vi.advanceTimersByTimeAsync(11_000);
  expect(ai.calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(2000);
  expect(ai.calls).toHaveLength(2);
  await answer;
});

test("gives up after two more tries, on the same model", async () => {
  ai.answer(refusal(503), refusal(503), refusal(503), "too late");
  expect(await outcome(ask())).toBe("busy");
  expect(ai.left).toBe(1);
  expect(new Set(ai.tiers)).toEqual(new Set(["strong"]));
});

test.each([
  ["the daily limit", refusal(429, day), "daily-limit"],
  ["a limit with a long wait", refusal(429, long), "busy"],
  ["a wrong key", refusal(403), "not-set-up"],
  ["a bad request", refusal(400), "failed"],
  ["a refusal to write it", { text: "", finish: "content-filter" } as const, "blocked"],
  ["an answer that was cut off", { text: "<div>Half", finish: "length" } as const, "unusable"],
])("doesn't try again after %s", async (_what, answer, reason) => {
  ai.answer(answer, "never asked");
  expect(await outcome(ask())).toBe(reason);
  expect(ai.left).toBe(1);
  expect(ai.sent("$ai_generation")).toMatchObject([{ properties: { $ai_is_error: true, $ai_error: reason } }]);
});

test("without a key no model is called", async () => {
  ai.setReady(false);
  expect(await outcome(ask())).toBe("not-set-up");
  expect(ai.calls).toHaveLength(0);
});

test("an answer in the wrong shape is asked for again", async () => {
  const schema = z.object({ title: z.string() });
  const call = { job, name: "build_brief", tier: "strong", instructions: "", prompt: "x", schema } as const;
  ai.answer('{"title": 5}', "not json", '{"title": "Maya"}');
  const answer = generate(call);
  await vi.advanceTimersByTimeAsync(10_000);
  expect((await answer).output).toEqual({ title: "Maya" });
  // The log says where it broke, without what was written there.
  expect(vi.mocked(console.error).mock.calls.flat().join()).toContain("build_brief didn't fit: title invalid_type");
  // What an unusable answer took still counts.
  expect(ai.sent("$ai_generation")[0].properties.$ai_output_tokens).toBe(200);
});

test("stops waiting for a model that never answers", async () => {
  vi.useRealTimers();
  ai.answer("hang", "hang", "never asked");
  await expect(ask({ timeoutMs: 20 })).rejects.toMatchObject({ reason: "timeout" });
  expect(ai.calls).toHaveLength(2);
});

test("a request that ran out of time says so, and doesn't ask again", async () => {
  vi.useRealTimers();
  const limit = timeLimit(undefined, 20);
  ai.answer("hang", "never asked");
  await expect(ask({ signal: limit.signal })).rejects.toMatchObject({ reason: "timeout" });
  await expect(ask({ signal: limit.signal })).rejects.toMatchObject({ reason: "timeout" });
  expect(ai.left).toBe(1);
  limit.clear();
});

test("a request with a time limit still stops when its user leaves", async () => {
  vi.useRealTimers();
  const stop = new AbortController();
  const limit = timeLimit(stop.signal, 60_000);
  ai.answer("hang");
  const answer = ask({ signal: limit.signal });
  setTimeout(() => stop.abort(), 10);
  await expect(answer).rejects.toMatchObject({ reason: "stopped" });
  limit.clear();
});

test("stops at once when nobody wants the answer any more", async () => {
  vi.useRealTimers();
  const stop = new AbortController();
  ai.answer("hang", "never asked");
  const answer = ask({ signal: stop.signal });
  setTimeout(() => stop.abort(), 10);
  await expect(answer).rejects.toMatchObject({ reason: "stopped" });
  expect(ai.left).toBe(1);
});
