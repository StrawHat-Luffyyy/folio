import "server-only";
import { APICallError, generateText, NoObjectGeneratedError, Output, TypeValidationError, type LanguageModelUsage } from "ai";
import { z } from "zod";
import { traceGeneration } from "@/lib/analytics/server";
import { chooseModel, type Tier } from "./models";

/*
 * The only place a model is called. Each attempt is traced in PostHog, also the ones that fail.
 * When a model can't answer, this says so. It never turns to another model, which could cost money.
 */

const messages = {
  "not-set-up": "AI isn’t set up here yet.",
  busy: "The AI is busy right now. Wait a minute, then try again.",
  "daily-limit": "The AI has reached its limit for today. Try again tomorrow.",
  timeout: "The AI took too long to answer. Try again.",
  blocked: "The AI wouldn’t write this one. Try describing it differently.",
  unusable: "The AI’s answer couldn’t be used. Try again.",
  failed: "The AI couldn’t be reached. Try again in a moment.",
  stopped: "Stopped.",
} as const;

export type AiFailure = keyof typeof messages;

/** A model that couldn't answer. The message is safe to show. */
export class AiError extends Error {
  name = "AiError";
  constructor(
    readonly reason: AiFailure,
    readonly status?: number,
  ) {
    super(messages[reason]);
  }
}

/** What a call is for, so its trace can be found again. */
export type Job = {
  userId: string;
  siteId: string;
  /** The same for every call of one build or edit. */
  requestId: string;
  signal?: AbortSignal;
};

/**
 * A signal that stops a request's AI work when nobody wants it any more, or after this long. Then
 * there is still time to save and to say so before the host ends the request. Call `clear` at the end.
 */
export function timeLimit(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; clear: () => void } {
  const stop = new AbortController();
  const leave = () => stop.abort(new AiError("stopped"));
  const timer = setTimeout(() => stop.abort(new AiError("timeout")), ms);
  if (signal?.aborted) leave();
  else signal?.addEventListener("abort", leave, { once: true });
  return {
    signal: stop.signal,
    clear() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", leave);
    },
  };
}

const whyStopped = (signal: AbortSignal) => (signal.reason instanceof AiError ? signal.reason : new AiError("stopped"));

type Call<T> = {
  job: Job;
  /** What this call does, such as `build_section`. Never anything a user wrote. */
  name: string;
  tier: Tier;
  instructions: string;
  prompt: string;
  /** The answer's shape. Without it the answer is plain text. */
  schema?: z.ZodType<T>;
  timeoutMs?: number;
};

const MAX_RETRIES = 2;
/** A timeout has already taken its time and a request from the daily limit, so it gets one more try. */
const MAX_TIMEOUT_RETRIES = 1;
/** Models that think by default spend most of their tokens and time on it. Our briefs leave little to work out. */
const reasoning: Partial<Record<Tier, "low">> = { strong: "low" };
/** A limit that takes longer to lift is the user's to wait for, not the request's. */
const LONGEST_WAIT = 30_000;
const MAX_OUTPUT_TOKENS = 16_000;

export async function generate(call: Call<string> & { schema?: undefined }): Promise<Answer<string>>;
export async function generate<T>(call: Call<T> & { schema: z.ZodType<T> }): Promise<Answer<T>>;
export async function generate<T>(call: Call<T>): Promise<Answer<T | string>> {
  for (let retries = 0; ; retries++) {
    try {
      return await attempt(call);
    } catch (error) {
      if (!(error instanceof Failed)) throw error;
      const { retryIn } = error;
      const most = error.reason.reason === "timeout" ? MAX_TIMEOUT_RETRIES : MAX_RETRIES;
      if (retryIn === null || retries >= most) throw error.reason;
      await wait(retryIn * (error.isHinted ? 1 : 2 ** retries), call.job.signal);
    }
  }
}

export type Answer<T> = { output: T; model: string };

/** One attempt that failed, and how long to wait before the next. Null if that wouldn't help. */
class Failed extends Error {
  constructor(
    readonly reason: AiError,
    readonly retryIn: number | null,
    readonly isHinted = false,
  ) {
    super(reason.message);
  }
}

async function attempt<T>(call: Call<T>): Promise<Answer<T | string>> {
  const { job, name, tier, instructions, prompt, schema, timeoutMs = 90_000 } = call;
  if (job.signal?.aborted) throw whyStopped(job.signal);
  const chosen = chooseModel(tier);
  if (!chosen) throw new AiError("not-set-up");

  // Not `AbortSignal.any`, which can be garbage collected while the model is still working.
  const stop = new AbortController();
  const abort = () => stop.abort();
  let isLate = false;
  const timer = setTimeout(() => {
    isLate = true;
    abort();
  }, timeoutMs);
  job.signal?.addEventListener("abort", abort, { once: true });
  const started = performance.now();
  let usage: LanguageModelUsage | undefined;
  let failure: Failed | null = null;
  try {
    const shared = {
      model: chosen.model,
      instructions,
      prompt,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      reasoning: reasoning[tier],
      maxRetries: 0,
      abortSignal: stop.signal,
      // Ours is below. The SDK's own would record what people wrote.
      telemetry: { isEnabled: false },
    };
    const result = schema
      ? await generateText({ ...shared, output: Output.object({ schema }) })
      : await generateText(shared);
    usage = result.usage;
    if (result.finishReason === "content-filter") throw new AiError("blocked");
    if (result.finishReason !== "stop") throw new AiError("unusable");
    // Output.object has checked it against the schema.
    return { output: schema ? (result.output as T) : result.text, model: chosen.id };
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      usage = error.usage;
      console.error(`The AI's answer for ${name} didn't fit: ${misfits(error.cause)}`);
    }
    failure = explain(error, { signal: job.signal, isLate });
    throw failure;
  } finally {
    clearTimeout(timer);
    job.signal?.removeEventListener("abort", abort);
    await traceGeneration({
      userId: job.userId,
      siteId: job.siteId,
      traceId: job.requestId,
      name,
      provider: chosen.provider,
      model: chosen.id,
      price: chosen.price,
      latencyMs: performance.now() - started,
      inputTokens: usage?.inputTokens,
      outputTokens: usage?.outputTokens,
      reasoningTokens: usage?.outputTokenDetails.reasoningTokens,
      cachedTokens: usage?.inputTokenDetails.cacheReadTokens,
      error: failure?.reason.reason,
      status: failure ? failure.reason.status : 200,
    });
  }
}

/** Where an answer broke its schema. Only the places, since the rest can hold what someone wrote. */
function misfits(cause: unknown): string {
  const issues = TypeValidationError.isInstance(cause) && cause.cause instanceof z.ZodError ? cause.cause.issues : [];
  return issues.map(({ path, code }) => `${path.join(".")} ${code}`).join(", ") || "it wasn't readable JSON";
}

function explain(error: unknown, { signal, isLate }: { signal?: AbortSignal; isLate: boolean }): Failed {
  if (signal?.aborted) return new Failed(whyStopped(signal), null);
  if (isLate) return new Failed(new AiError("timeout"), 0);
  if (error instanceof AiError) return new Failed(error, null);
  if (NoObjectGeneratedError.isInstance(error)) return new Failed(new AiError("unusable"), 0);
  if (!APICallError.isInstance(error)) return new Failed(new AiError("failed"), 1000);

  const { statusCode: status, responseBody = "" } = error;
  if (status === 429) {
    // Google says which limit it was only in the body. Its daily ones come with a short wait too.
    if (/per_?day/i.test(responseBody)) return new Failed(new AiError("daily-limit", status), null);
    const seconds = responseBody.match(/"retryDelay":\s*"([\d.]+)s"/)?.[1] ?? error.responseHeaders?.["retry-after"];
    const hint = seconds ? Number(seconds) * 1000 : NaN;
    if (!Number.isFinite(hint)) return new Failed(new AiError("busy", status), 5000);
    return new Failed(new AiError("busy", status), hint <= LONGEST_WAIT ? hint : null, true);
  }
  if (status === undefined || status >= 500) {
    return new Failed(new AiError(status === 503 ? "busy" : "failed", status), 1000);
  }
  // A wrong key, model name or request. Our fault, so it's for the logs and not for the user.
  console.error(`The AI provider refused a request with status ${status}: ${error.message}`);
  return new Failed(new AiError(status === 401 || status === 403 ? "not-set-up" : "failed", status), null);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal ? whyStopped(signal) : new AiError("stopped"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
  });
}
