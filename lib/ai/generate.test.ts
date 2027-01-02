import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { tracesSent } from "@/lib/analytics/server";
import { ai, refusal } from "@/test/ai";
import { AiError, generate, rests, timeLimit } from "./generate";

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
  rests.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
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
        attempt: 1,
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

test("with one model, gives up after five more tries", async () => {
  ai.answer(...Array.from({ length: 6 }, () => refusal(503)), "too late");
  expect(await outcome(ask())).toBe("busy");
  expect(ai.left).toBe(1);
});

describe("with more models", () => {
  const models = () => ai.sent("$ai_generation").map(({ properties }) => properties.$ai_model);
  beforeEach(() => ai.addModels("second", "third"));

  test.each([
    ["its daily limit", refusal(429, day)],
    ["a short rate limit", refusal(429, minute)],
    ["a long rate limit", refusal(429, long)],
    ["a server error", refusal(500)],
    ["being overloaded", refusal(503)],
    ["a lost connection", new Error("socket")],
    ["a wrong key", refusal(403)],
    ["a wrong name", refusal(404)],
    ["a bad request", refusal(400)],
    ["an answer that was cut off", { text: "<div>Half", finish: "length" } as const],
  ])("turns to the next at once after %s", async (_what, problem) => {
    ai.answer(problem, "Hello");
    const started = Date.now();
    expect(await ask()).toMatchObject({ output: "Hello", model: "second", isFallback: true });
    expect(Date.now()).toBe(started);
    expect(ai.sent("$ai_generation")).toMatchObject([
      { properties: { $ai_model: "test-strong", attempt: 1, $ai_is_error: true } },
      { properties: { $ai_model: "second", attempt: 2, $ai_is_error: false } },
    ]);
  });

  test("doesn't wait as long for an answer as it does for the last one", async () => {
    ai.answer("hang", "hang", "hang", "Hello");
    const answer = ask();
    await vi.advanceTimersByTimeAsync(39_000);
    expect(ai.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(ai.calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(ai.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(80_000);
    expect(ai.calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await answer).toMatchObject({ model: "test-strong", isFallback: false });
  });

  test.each([
    ["an overloaded one", refusal(503), 5 * 60_000],
    ["one at its daily limit", refusal(429, day), 60 * 60_000],
    ["one at its minute limit", refusal(429, long), 55_000],
  ])("leaves %s alone for a while, also in later calls", async (_what, problem, rest) => {
    ai.answer(problem, "a", "b", "c");
    await ask();
    vi.setSystemTime(Date.now() + rest - 1000);
    await ask();
    vi.setSystemTime(Date.now() + 2000);
    await ask();
    expect(models()).toEqual(["test-strong", "second", "second", "test-strong"]);
  });

  test("leaves one alone for longer each time it is still overloaded, until it answers", async () => {
    const minutes = (count: number) => vi.setSystemTime(Date.now() + count * 60_000);
    ai.answer(refusal(503), "a", refusal(503), "b", "c", "d", refusal(503), "e", "f");
    await ask();
    minutes(6);
    await ask();
    minutes(6);
    await ask();
    minutes(5);
    await ask();
    await ask();
    minutes(6);
    await ask();
    expect(models()).toEqual([
      "test-strong", "second", // 5 minutes
      "test-strong", "second", // now 10
      "second",
      "test-strong", // It answers, so the next rest is a short one again.
      "test-strong", "second",
      "test-strong",
    ]);
  });

  test.each([
    ["an answer", "Late"],
    ["an overloaded model", refusal(503)],
    ["a shorter limit", refusal(429, minute)],
  ])("%s that comes in late doesn't lift a limit another call ran into", async (_what, late) => {
    let arrive = () => {};
    ai.answer(new Promise((resolve) => (arrive = () => resolve(late))), refusal(429, day), "b", "c");
    const first = ask();
    await vi.advanceTimersByTimeAsync(1);
    await ask();
    const limit = rests.get("test/test-strong");
    expect(limit).toMatchObject({ isFirm: true, reason: "daily-limit" });
    arrive();
    await first;
    expect(rests.get("test/test-strong")).toEqual(limit);
  });

  test("an unusable answer says nothing about the next call", async () => {
    ai.answer({ text: "", finish: "length" }, "a", "b");
    await ask();
    await ask();
    expect(models()).toEqual(["test-strong", "second", "test-strong"]);
  });

  test("asks an overloaded one again when there is no other", async () => {
    ai.answer(refusal(503), refusal(429, day), refusal(429, day), "Hello");
    expect(await outcome(ask())).toBe("Hello");
    expect(models()).toEqual(["test-strong", "second", "third", "test-strong"]);
  });

  test("waits for one at a short limit when the others are overloaded", async () => {
    ai.answer(refusal(503), refusal(429, minute), refusal(503), refusal(429, minute), "Hello");
    expect(await outcome(ask())).toBe("Hello");
    expect(models()).toEqual(["test-strong", "second", "third", "second", "second"]);
  });

  test("gives up after five more tries when all of them had their turn", async () => {
    ai.answer(...Array.from({ length: 8 }, () => refusal(503)), "too late");
    expect(await outcome(ask())).toBe("busy");
    expect(ai.left).toBe(1);
  });

  test("the limit is only reached for today when it is for all of them, and then none is asked", async () => {
    ai.answer(refusal(429, day), refusal(429, day), refusal(429, day), "never asked");
    expect(await outcome(ask())).toBe("daily-limit");
    expect(await outcome(ask())).toBe("daily-limit");
    expect(ai.left).toBe(1);
  });

  test("says it's busy when only some are at their daily limit", async () => {
    ai.answer(refusal(429, day), refusal(429, long), refusal(429, day));
    expect(await outcome(ask())).toBe("busy");
  });

  test("OpenRouter's daily limit goes for all its models", async () => {
    ai.answer(refusal(429, { error: { message: "Rate limit exceeded: free-models-per-day" } }), "never asked");
    expect(await outcome(ask())).toBe("daily-limit");
    expect(ai.left).toBe(1);
  });

  test("gives each its turn, however many there are", async () => {
    ai.addModels("fourth", "fifth");
    ai.answer(refusal(503), refusal(503), refusal(503), refusal(503), "Hello");
    expect(await ask()).toMatchObject({ model: "fifth" });
  });

  test("doesn't take a request that was turned down to another", async () => {
    ai.answer({ text: "", finish: "content-filter" }, "never asked");
    expect(await outcome(ask())).toBe("blocked");
    expect(ai.left).toBe(1);
  });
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

test("a request waits for its own traces and not for those of others", async () => {
  const call = (requestId: string) =>
    generate({ job: { ...job, requestId }, name: "edit", tier: "fast", instructions: "", prompt: "x" });
  let arrive = () => {};
  ai.holdTraces(new Promise<void>((resolve) => (arrive = resolve)));
  ai.answer("a", "b");
  await call("slow");
  ai.holdTraces(Promise.resolve());
  await call("quick");
  let isSlowSent = false;
  const slow = tracesSent("slow").then(() => (isSlowSent = true));
  await tracesSent("quick");
  expect(isSlowSent).toBe(false);
  arrive();
  await slow;
});

test.each([["unusable answers", "not json"], ["timeouts", "hang"]])("being overloaded doesn't count towards the limit on %s", async (_what, problem) => {
  ai.answer(refusal(503), refusal(503), problem, '{"title": "Maya"}');
  const schema = z.object({ title: z.string() });
  const call = { job, name: "build_brief", tier: "strong", instructions: "", prompt: "x", schema, timeoutMs: 1000 } as const;
  expect(await outcome(generate(call).then(({ output }) => ({ output: output.title })))).toBe("Maya");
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
