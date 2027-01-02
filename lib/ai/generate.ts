import "server-only";
import { APICallError, generateText, NoObjectGeneratedError, Output, TypeValidationError, type LanguageModelUsage } from "ai";
import { z } from "zod";
import { traceGeneration } from "@/lib/analytics/server";
import { modelsFor, type ChosenModel, type Tier } from "./models";

/*
 * The only place a model is called. Each attempt is traced in PostHog, also the ones that fail.
 * When a model can't answer, the next one in its tier is asked. models.ts sees to it that all are free.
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
  /** For the last model left. With another one to turn to, it's `PATIENCE`. */
  timeoutMs?: number;
};

/** For one call, after each model had its turn. Busy spells of OpenRouter's free models last up to half a minute. */
const MORE_TRIES = 5;
/** How long to wait for an answer while there is another model to ask. Good ones took up to 30 and 7 seconds. */
const PATIENCE: Record<Tier, number> = { strong: 40_000, fast: 15_000, sketch: 10_000 };
/** How long to leave a model alone after it failed. An overloaded one gets twice as long each time in a row. */
const REST = { overloaded: 5 * 60_000, longest: 60 * 60_000, minuteLimit: 60_000, dailyLimit: 60 * 60_000, refused: 5 * 60_000 };
/** Models that think by default spend most of their tokens and time on it. Our briefs leave little to work out. */
const reasoning: Partial<Record<Tier, "low">> = { strong: "low" };
/** A limit that takes longer to lift is the user's to wait for, not the request's. */
const LONGEST_WAIT = 30_000;
const MAX_OUTPUT_TOKENS = 16_000;

export async function generate(call: Call<string> & { schema?: undefined }): Promise<Answer<string>>;
export async function generate<T>(call: Call<T> & { schema: z.ZodType<T> }): Promise<Answer<T>>;
export async function generate<T>(call: Call<T>): Promise<Answer<T | string>> {
  const models = modelsFor(call.tier);
  if (models.length === 0) throw new AiError("not-set-up");
  const failed: Failures = new Map();

  for (let number = 1; ; number++) {
    const next = number <= models.length + MORE_TRIES ? pick(models, failed) : null;
    if (!next) throw new AiError(overall(models, failed));
    await wait(next.at - Date.now(), call.job.signal);
    const { chosen, hasOther } = next;
    try {
      const answer = await attempt(call, chosen, { number, hasOther });
      // A limit that another call ran into meanwhile still stands.
      if (!firmRest(keyOf(chosen))) rests.delete(keyOf(chosen));
      return { ...answer, isFallback: chosen !== models[0] };
    } catch (error) {
      if (!(error instanceof Failed)) throw error;
      const { reason, rest, retryIn } = error;
      if (reason.reason === "stopped" || reason.reason === "blocked" || call.job.signal?.aborted) throw reason;
      const now = Date.now();
      if (rest) {
        const key = rest.forAll ? chosen.provider : keyOf(chosen);
        // Calls at the same time fail together, which counts as once.
        const last = rests.get(key);
        const inARow = rest.isFirm ? 0 : last && last.until > now ? last.inARow : (last?.inARow ?? 0) + 1;
        const ms = inARow > 1 ? Math.min(rest.ms * 2 ** (inARow - 1), REST.longest) : rest.ms;
        const until = now + ms;
        // Nor does a late failure shorten one.
        const firm = firmRest(key);
        if (!firm || (rest.isFirm && until > firm.until)) {
          rests.set(key, { until, isFirm: rest.isFirm, reason: reason.reason, inARow });
        }
      }
      // A second timeout has taken enough of everyone's time, and after three useless answers a fourth won't help.
      const all = [...(failed.get(chosen)?.all ?? []), reason.reason];
      const same = all.filter((other) => other === reason.reason).length;
      const isOver = retryIn === null || same >= (reason.reason === "timeout" ? 2 : reason.reason === "unusable" ? 3 : Infinity);
      failed.set(chosen, { reason: reason.reason, again: isOver ? Infinity : now + retryIn * 2 ** (all.length - 1), all });
    }
  }
}

/** `isFallback` if it isn't from the tier's first model. */
export type Answer<T> = { output: T; model: string; isFallback: boolean };

/**
 * Models that failed lately, and until when others go first. A firm rest is a limit: asking sooner is
 * no use. Kept in memory, since another server finds out for the price of one refused request.
 */
export const rests = new Map<string, { until: number; isFirm: boolean; reason: AiFailure; inARow: number }>();
const keyOf = ({ provider, id }: ChosenModel) => `${provider}/${id}`;

/** The limit that this model or provider is at now, if any. */
function firmRest(key: string) {
  const rest = rests.get(key);
  return rest?.isFirm && rest.until > Date.now() ? rest : undefined;
}

function restOf(chosen: ChosenModel) {
  const now = Date.now();
  const current = [rests.get(chosen.provider), rests.get(keyOf(chosen))].filter((rest) => rest && rest.until > now);
  return current.find((rest) => rest?.isFirm) ?? current[0];
}

/** What went wrong in one call, last and in `all` tries, and from when each model may be asked again. */
type Failures = Map<ChosenModel, { reason: AiFailure; again: number; all: AiFailure[] }>;

/** The model to ask next and when, or null if none could answer soon. */
function pick(models: ChosenModel[], failed: Failures): { chosen: ChosenModel; at: number; hasOther: boolean } | null {
  const fresh = models.filter((model) => !failed.has(model) && !restOf(model));
  if (fresh.length > 0) return { chosen: fresh[0], at: 0, hasOther: fresh.length > 1 };
  // All of them failed lately. Ask the one that can be asked first, and an overloaded one only if it's
  // all there is: another's limit for this minute is over sooner.
  const now = Date.now();
  const [soonest] = models
    .map((chosen) => {
      const rest = restOf(chosen);
      const at = Math.max(failed.get(chosen)?.again ?? 0, rest?.isFirm ? rest.until : 0);
      return { chosen, at, hasOther: false, isOverloaded: !!rest && rest.until - now > REST.minuteLimit };
    })
    .filter(({ at }) => at - now <= LONGEST_WAIT)
    .toSorted((a, b) => Number(a.isOverloaded) - Number(b.isOverloaded) || a.at - b.at);
  return soonest ?? null;
}

/** What to say when no model could answer. */
function overall(models: ChosenModel[], failed: Failures): AiFailure {
  const reasons = models.flatMap((model) => failed.get(model)?.reason ?? restOf(model)?.reason ?? []);
  if (new Set(reasons).size === 1) return reasons[0];
  // It's only over for today when that goes for all of them.
  return reasons.some((reason) => reason === "busy" || reason === "daily-limit") ? "busy" : (reasons.at(-1) ?? "failed");
}

type Rest = {
  ms: number;
  /** Asking sooner is no use. */
  isFirm: boolean;
  /** It goes for all of the provider's models. */
  forAll?: boolean;
};

/** One attempt that failed. */
class Failed extends Error {
  constructor(
    readonly reason: AiError,
    /** When the same model may be asked again if there is no other. Null if that wouldn't help. */
    readonly retryIn: number | null,
    readonly rest?: Rest,
  ) {
    super(reason.message);
  }
}

async function attempt<T>(
  call: Call<T>,
  chosen: ChosenModel,
  { number, hasOther }: { number: number; hasOther: boolean },
): Promise<{ output: T | string; model: string }> {
  const { job, name, tier, instructions, prompt, schema, timeoutMs = 90_000 } = call;
  if (job.signal?.aborted) throw whyStopped(job.signal);

  // Not `AbortSignal.any`, which can be garbage collected while the model is still working.
  const stop = new AbortController();
  const abort = () => stop.abort();
  let isLate = false;
  const timer = setTimeout(() => {
    isLate = true;
    abort();
  }, hasOther ? Math.min(PATIENCE[tier], timeoutMs) : timeoutMs);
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
    traceGeneration({
      userId: job.userId,
      siteId: job.siteId,
      traceId: job.requestId,
      name,
      attempt: number,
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
  const overloaded: Rest = { ms: REST.overloaded, isFirm: false };
  if (isLate) return new Failed(new AiError("timeout"), 0, overloaded);
  if (error instanceof AiError) return new Failed(error, null);
  if (NoObjectGeneratedError.isInstance(error)) return new Failed(new AiError("unusable"), 0);
  if (!APICallError.isInstance(error)) return new Failed(new AiError("failed"), 1000, overloaded);

  const { statusCode: status, responseBody = "" } = error;
  if (status === 429) {
    // Which limit it was is only in the body. Google's daily ones come with a short wait too.
    const forAll = /free-models-per/i.test(responseBody);
    if (/per[-_]?day/i.test(responseBody)) {
      return new Failed(new AiError("daily-limit", status), 0, { ms: REST.dailyLimit, isFirm: true, forAll });
    }
    const seconds = responseBody.match(/"retryDelay":\s*"([\d.]+)s"/)?.[1] ?? error.responseHeaders?.["retry-after"];
    const hint = seconds ? Number(seconds) * 1000 : NaN;
    if (Number.isFinite(hint)) return new Failed(new AiError("busy", status), hint, { ms: hint, isFirm: true, forAll });
    return new Failed(new AiError("busy", status), 5000, { ms: REST.minuteLimit, isFirm: false, forAll });
  }
  if (status === undefined || status >= 500) {
    return new Failed(new AiError(status === 503 ? "busy" : "failed", status), 1000, overloaded);
  }
  // A wrong key, model name or request. Our fault, so it's for the logs and not for the user.
  console.error(`The AI provider refused a request with status ${status}: ${error.message}`);
  // A bad request may be only this one's problem, so others can still ask the model.
  const rest = status === 400 ? undefined : { ms: REST.refused, isFirm: true };
  return new Failed(new AiError(status === 401 || status === 403 ? "not-set-up" : "failed", status), null, rest);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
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
