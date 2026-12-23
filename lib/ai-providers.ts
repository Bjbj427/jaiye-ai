import OpenAI from "openai";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type Target = {
  key: string;
  providerId: string;
  providerLabel: string;
  apiKey: string;
  baseURL: string;
  model: string;
  sharedCooldown: boolean;
  headers?: Record<string, string>;
  extraBody?: Record<string, unknown>;
};

export type Councillor = {
  providerId: string;
  providerLabel: string;
  model: string;
};

export type ChatStart =
  | {
      ok: true;
      target: Target;
      fallbackCount: number;
      stream: ReadableStream<Uint8Array>;
      mode: "single" | "council";
      councillors: Councillor[];
    }
  | { ok: false; status: number; error: string };

type ProviderDef = {
  id: string;
  label: string;
  keyEnv: string;
  baseUrlEnv: string;
  defaultBaseURL: string;
  modelsEnv: string;
  defaultModels: string[];
  // True when the provider's rate/quota limits are shared across all models on
  // the account (e.g. OpenRouter free models: 50 requests/day in total).
  sharedCooldown?: boolean;
  headers?: () => Record<string, string> | undefined;
  extraBody?: () => Record<string, unknown> | undefined;
};

// Default order is "best to least best". Override with AI_PROVIDER_ORDER.
// Every provider below has a free tier that does not require a credit card.
const DEFAULT_ORDER = [
  "tokenharbor",
  "gemini",
  "openrouter",
  "groq",
  "deepseek",
  "qwen",
  "nvidia",
  "cerebras",
  "sambanova",
  "mistral",
  "beatapi",
];

const PROVIDER_DEFS: Record<string, ProviderDef> = {
  tokenharbor: {
    id: "tokenharbor",
    label: "Token Harbor",
    keyEnv: "TOKENHARBOR_API_KEY",
    baseUrlEnv: "TOKENHARBOR_BASE_URL",
    defaultBaseURL: "https://tokenharbor.ai/v1",
    modelsEnv: "TOKENHARBOR_MODELS",
    // Free routes (verified live Dec 2026, no card). DeepSeek V4.1 Flash is the
    // strongest free model we can reach, so it goes first. The free allowance is
    // shared across free models, hence sharedCooldown.
    defaultModels: [
      "deepseek-v4.1-flash:free",
      "deepseek-v4-flash:free",
      "mimo-v2.6-flash:free",
      "mimo-v2.5:free",
    ],
    sharedCooldown: true,
  },
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    keyEnv: "DEEPSEEK_API_KEY",
    baseUrlEnv: "DEEPSEEK_BASE_URL",
    defaultBaseURL: "https://api.deepseek.com",
    modelsEnv: "DEEPSEEK_MODELS",
    defaultModels: ["deepseek-v4-pro", "deepseek-flash"],
    extraBody: () => ({
      // Thinking mode is on by default on DeepSeek V4. Disable it for faster,
      // cheaper chat replies unless DEEPSEEK_THINKING=enabled.
      thinking: { type: env("DEEPSEEK_THINKING") === "enabled" ? "enabled" : "disabled" },
    }),
  },
  gemini: {
    id: "gemini",
    label: "Gemini",
    keyEnv: "GEMINI_API_KEY",
    baseUrlEnv: "GEMINI_BASE_URL",
    defaultBaseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    modelsEnv: "GEMINI_MODELS",
    // Free-tier models verified working with a new AI Studio key (Dec 2026).
    // Each has its own per-model free quota, so we rotate through them before
    // leaving Gemini for the next provider.
    defaultModels: [
      "gemini-3.5-flash-lite",
      "gemini-3-flash-preview",
      "gemini-3.1-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-3.1-flash-lite-preview",
    ],
  },
  qwen: {
    id: "qwen",
    label: "Qwen",
    keyEnv: "QWEN_API_KEY",
    baseUrlEnv: "QWEN_BASE_URL",
    defaultBaseURL: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    modelsEnv: "QWEN_MODELS",
    defaultModels: ["qwen-plus"],
    extraBody: () => {
      const thinking = env("QWEN_ENABLE_THINKING");
      return thinking === "true" || thinking === "false"
        ? { enable_thinking: thinking === "true" }
        : undefined;
    },
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    keyEnv: "OPENROUTER_API_KEY",
    baseUrlEnv: "OPENROUTER_BASE_URL",
    defaultBaseURL: "https://openrouter.ai/api/v1",
    modelsEnv: "OPENROUTER_MODELS",
    defaultModels: [
      "nvidia/nemotron-3.5-lightning:free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "z-ai/glm-5.3:free",
      "~z-ai/glm-latest:free",
      "prime-intellect/intellect-4:free",
      "google/gemma-4-31b-it:free",
      "google/gemma-4-26b-a4b-it:free",
      "recursive/flint-v1.1:free",
      "liquid/lfm-3-1.7b:free",
    ],
    sharedCooldown: true,
    headers: () => ({
      "HTTP-Referer": env("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000",
      "X-Title": "AYSEC AI",
    }),
  },
  groq: {
    id: "groq",
    label: "Groq",
    keyEnv: "GROQ_API_KEY",
    baseUrlEnv: "GROQ_BASE_URL",
    defaultBaseURL: "https://api.groq.com/openai/v1",
    modelsEnv: "GROQ_MODELS",
    defaultModels: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  },
  nvidia: {
    id: "nvidia",
    label: "NVIDIA NIM",
    keyEnv: "NVIDIA_API_KEY",
    baseUrlEnv: "NVIDIA_BASE_URL",
    defaultBaseURL: "https://integrate.api.nvidia.com/v1",
    modelsEnv: "NVIDIA_MODELS",
    defaultModels: [
      "deepseek-ai/deepseek-v4.1-flash",
      "moonshotai/kimi-k3.1-pro",
      "qwen/qwen4-35b-a3b",
      "z-ai/glm-5.3-flash",
      "minimaxai/minimax-m3.1-flash",
      "thinkingmachines/inkling-2-small",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3-ultra-550b-a55b",
    ],
  },
  cerebras: {
    id: "cerebras",
    label: "Cerebras",
    keyEnv: "CEREBRAS_API_KEY",
    baseUrlEnv: "CEREBRAS_BASE_URL",
    defaultBaseURL: "https://api.cerebras.ai/v1",
    modelsEnv: "CEREBRAS_MODELS",
    defaultModels: ["qwen-3.8-27b", "gpt-oss-120b"],
  },
  sambanova: {
    id: "sambanova",
    label: "SambaNova",
    keyEnv: "SAMBANOVA_API_KEY",
    baseUrlEnv: "SAMBANOVA_BASE_URL",
    defaultBaseURL: "https://api.sambanova.ai/v1",
    modelsEnv: "SAMBANOVA_MODELS",
    defaultModels: ["GLM-5.3", "MiniMax-M3.1-Flash", "gpt-oss-120b", "gemma-4-31B-it"],
  },
  mistral: {
    id: "mistral",
    label: "Mistral",
    keyEnv: "MISTRAL_API_KEY",
    baseUrlEnv: "MISTRAL_BASE_URL",
    defaultBaseURL: "https://api.mistral.ai/v1",
    modelsEnv: "MISTRAL_MODELS",
    defaultModels: ["mistral-small-latest", "codestral-latest", "open-mistral-nemo"],
  },
  beatapi: {
    id: "beatapi",
    label: "BeatAPI",
    keyEnv: "BEATAPI_API_KEY",
    baseUrlEnv: "BEATAPI_BASE_URL",
    defaultBaseURL: "https://api.beatapi.io/v1",
    modelsEnv: "BEATAPI_MODELS",
    // hy4-flash-free is the zero-cost route (verified live). Free balance is
    // limited to 1 request/minute, so it sits at the end of the chain.
    defaultModels: ["hy4-flash-free"],
    sharedCooldown: true,
  },
};

export type PowerMode = "low" | "medium" | "high" | "max" | "ultra";

export const POWER_MODES: PowerMode[] = ["low", "medium", "high", "max", "ultra"];
export const DEFAULT_POWER: PowerMode = "max";

export function parsePower(value: unknown): PowerMode {
  return typeof value === "string" && (POWER_MODES as string[]).includes(value)
    ? (value as PowerMode)
    : DEFAULT_POWER;
}

type PowerConfig = {
  // 0 = plain failover with one answering model; >0 = council of N draft
  // models plus a lead model that merges their answers.
  councilSize: number;
  // Output token cap for the single answering model / the lead merger.
  maxTokens: number;
  // Output token cap for each councillor draft.
  councillorTokens: number;
};

// Low -> Ultra: more models and more output tokens per request. Higher tiers
// burn free-tier quota faster. Low/Medium/High use ONE model (quota-friendly);
// the multi-model "merge all together" council starts at Max.
const POWER_CONFIG: Record<PowerMode, PowerConfig> = {
  low: { councilSize: 0, maxTokens: 500, councillorTokens: 0 },
  medium: { councilSize: 0, maxTokens: 1100, councillorTokens: 0 },
  high: { councilSize: 0, maxTokens: 2048, councillorTokens: 0 },
  max: { councilSize: 3, maxTokens: 2048, councillorTokens: 1200 },
  ultra: { councilSize: 5, maxTokens: 3072, councillorTokens: 1500 },
};

const FIRST_CHUNK_TIMEOUT_MS = 25_000;
const COUNCILLOR_TIMEOUT_MS = 30_000;
const LEAD_FIRST_CHUNK_TIMEOUT_MS = 20_000;
const MAX_DRAFT_CHARS = 4000;

const SYSTEM_PROMPT =
  "You are Jaiye (users also say 'Ask Jide'), a helpful, capable assistant. Always reply in the same language as the user's latest message. If the user writes in English, reply entirely in clear English and never mix in Chinese, Japanese or Korean characters. For coding requests, explain clearly, produce correct code, and mention important assumptions. Never claim to have run code or changed files unless a connected tool actually did so.";

const COUNCILLOR_PROMPT =
  "You are one of several expert AI models on a council answering the same user request in parallel. Give your own best, accurate, self-contained answer to the user's latest message. Always reply in the same language as the user's latest message; if the user writes English, reply entirely in clear English with no Chinese, Japanese or Korean characters mixed in. For coding requests, produce correct complete code and mention key assumptions. Do not mention the council or other models.";

const LEAD_PROMPT =
  "You are the lead model of an AI council. You will see the user's conversation and several independent draft answers from other models to the user's latest message. Merge them into ONE final answer for the user: keep the most accurate and useful points, fix any mistakes or contradictions, and stay concise and clear. Always reply in the same language as the user's latest message; if the user writes English, reply entirely in clear English with no Chinese, Japanese or Korean characters mixed in. For code, give one clean, complete solution. Do not mention the drafts, the council, or other models unless the user asks about them.";

// In-memory cooldowns keyed by target ("provider:model") and, for providers
// with account-wide limits, by "provider:<id>". Best effort only: on serverless
// this resets on a cold start. Persist to Supabase when we need it shared.
type Cooldown = { until: number; reason: string };
const globalStore = globalThis as unknown as { __aysecCooldowns?: Map<string, Cooldown> };
const cooldowns = (globalStore.__aysecCooldowns ??= new Map<string, Cooldown>());

type StreamChunk = {
  choices?: Array<{
    delta?: { content?: string | null; reasoning_content?: string | null; reasoning?: string | null } | null;
  } | null>;
};
type StreamIterator = AsyncIterator<StreamChunk>;

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function readTargets(): Target[] {
  const order = splitList(env("AI_PROVIDER_ORDER") ?? DEFAULT_ORDER.join(",")).map((id) => id.toLowerCase());
  const targets: Target[] = [];

  for (const id of order) {
    const def = PROVIDER_DEFS[id];
    if (!def) continue;
    const apiKey = env(def.keyEnv);
    if (!apiKey) continue;
    const models = splitList(env(def.modelsEnv) ?? def.defaultModels.join(","));
    if (models.length === 0) continue;
    const baseURL = env(def.baseUrlEnv) ?? def.defaultBaseURL;

    for (const model of models) {
      targets.push({
        key: `${def.id}:${model}`,
        providerId: def.id,
        providerLabel: def.label,
        apiKey,
        baseURL,
        model,
        sharedCooldown: Boolean(def.sharedCooldown),
        headers: def.headers?.(),
        extraBody: def.extraBody?.(),
      });
    }
  }
  return targets;
}

function statusOf(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  if (error instanceof Error && /timed out/i.test(error.message)) return 408;
  return undefined;
}

function providerDetail(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const maybe = error as { error?: { message?: string }; message?: string };
    const message = maybe.error?.message || maybe.message || "";
    return String(message).replace(/\s+/g, " ").slice(0, 300);
  }
  return "";
}

function cooldownFor(error: unknown, status: number | undefined): number {
  const headers = (error as { headers?: Headers } | null)?.headers;
  const retryAfter = headers && typeof headers.get === "function" ? headers.get("retry-after") : null;
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 24 * 60 * 60 * 1000);
  }
  const detail = providerDetail(error).toLowerCase();
  if (status === 429) {
    const daily =
      /per[- ]day|\bdaily\b|requests per day|free-models-per-day|free allowance|free-model|tokens per day|\btpd\b|\brpd\b/.test(detail);
    if (daily) {
      const nextMidnight = new Date();
      nextMidnight.setUTCHours(24, 0, 0, 0);
      return Math.max(60_000, nextMidnight.getTime() - Date.now());
    }
    return 60_000;
  }
  if (status === 401 || status === 403 || status === 404) return 10 * 60_000;
  if (status === 402) return 60 * 60_000;
  return 2 * 60_000;
}

function isCooling(key: string, now: number): boolean {
  const entry = cooldowns.get(key);
  if (!entry) return false;
  if (entry.until <= now) {
    cooldowns.delete(key);
    return false;
  }
  return true;
}

function isReady(target: Target, now: number): boolean {
  if (isCooling(target.key, now)) return false;
  if (target.sharedCooldown && isCooling(`provider:${target.providerId}`, now)) return false;
  return true;
}

function recordCooldown(target: Target, error: unknown, status: number | undefined) {
  const until = Date.now() + cooldownFor(error, status);
  const reason = providerDetail(error) || `status ${status ?? "network"}`;
  cooldowns.set(target.key, { until, reason });
  if (
    target.sharedCooldown &&
    (status === 401 || status === 402 || status === 403 || status === 429)
  ) {
    cooldowns.set(`provider:${target.providerId}`, { until, reason });
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error("Provider timed out before responding."), { status: 408 }));
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(Object.assign(new Error("Request cancelled."), { status: 499 }));
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

function buildStream(options: {
  iterator: StreamIterator;
  first: IteratorResult<StreamChunk>;
  signal: AbortSignal;
  outerSignal: AbortSignal;
  onDone: () => void;
}): ReadableStream<Uint8Array> {
  const { iterator, first, signal, outerSignal, onDone } = options;
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      let emitted = false;
      let reasoning = "";
      try {
        let step: IteratorResult<StreamChunk> | null = first;
        while (!step.done) {
          const delta = step.value.choices?.[0]?.delta;
          const content = delta?.content;
          if (content) {
            emitted = true;
            controller.enqueue(encoder.encode(content));
          } else if (delta?.reasoning_content || delta?.reasoning) {
            // Reasoning models stream thought tokens separately. Hold them and
            // only show them if the model finished without a visible answer.
            reasoning += delta.reasoning_content ?? delta.reasoning ?? "";
          }
          if (signal.aborted) break;
          step = await iterator.next();
        }
        if (!emitted && reasoning) controller.enqueue(encoder.encode(reasoning));
        controller.close();
      } catch (error) {
        if (outerSignal.aborted) {
          controller.close();
          return;
        }
        console.error("[ai] stream error", providerDetail(error));
        const note = emitted
          ? "\n\n[The AI connection ended unexpectedly.]"
          : "The AI connection ended before a reply was produced. Please try again.";
        controller.enqueue(encoder.encode(note));
        controller.close();
      } finally {
        onDone();
      }
    },
    cancel() {
      onDone();
    },
  });
}

function prioritizeTargets(targets: Target[], preferred?: string): Target[] {
  if (!preferred) return targets;
  const index = targets.findIndex((target) => target.key === preferred);
  if (index <= 0) return targets;
  return [targets[index], ...targets.slice(0, index), ...targets.slice(index + 1)];
}

async function startSingleStream(
  messages: ChatMessage[],
  outerSignal: AbortSignal,
  maxTokens: number,
  preferred?: string
): Promise<ChatStart> {
  const targets = readTargets();
  if (targets.length === 0) {
    return {
      ok: false,
      status: 503,
      error:
        "No AI provider is configured. Add at least one API key to .env.local (e.g. DEEPSEEK_API_KEY, GEMINI_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, NVIDIA_API_KEY, SAMBANOVA_API_KEY or OPENROUTER_API_KEY).",
    };
  }

  const now = Date.now();
  const ready = prioritizeTargets(targets.filter((target) => isReady(target, now)), preferred);
  if (ready.length === 0) {
    const waits: number[] = [];
    for (const target of targets) {
      const own = cooldowns.get(target.key);
      if (own && own.until > now) waits.push(own.until);
      if (target.sharedCooldown) {
        const shared = cooldowns.get(`provider:${target.providerId}`);
        if (shared && shared.until > now) waits.push(shared.until);
      }
    }
    const soonest = waits.length > 0 ? Math.min(...waits) : now + 60_000;
    const minutes = Math.max(1, Math.ceil((soonest - now) / 60_000));
    return {
      ok: false,
      status: 429,
      error: `All AI models are cooling down after hitting free-tier limits. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  let fallbackCount = 0;
  const failures: Array<{ target: Target; status?: number; detail: string }> = [];

  for (const target of ready) {
    if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };
    // Re-check: an earlier failure in this same request may have cooled down
    // the whole provider (sharedCooldown), so skip its remaining models.
    if (!isReady(target, Date.now())) continue;

    const attempt = new AbortController();
    const forwardAbort = () => attempt.abort();
    outerSignal.addEventListener("abort", forwardAbort, { once: true });
    const cleanupAbort = () => outerSignal.removeEventListener("abort", forwardAbort);

    try {
      const client = new OpenAI({
        apiKey: target.apiKey,
        baseURL: target.baseURL,
        defaultHeaders: target.headers,
        // Failover is handled below; avoid the SDK's own retry loop delaying it.
        maxRetries: 0,
      });
      const completion = await client.chat.completions.create(
        {
          model: target.model,
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          max_tokens: maxTokens,
          stream: true,
          ...(target.extraBody ? { extra_body: target.extraBody } : {}),
        },
        { signal: attempt.signal }
      );

      const iterator = completion[Symbol.asyncIterator]() as StreamIterator;
      const first = await withTimeout(iterator.next(), FIRST_CHUNK_TIMEOUT_MS, outerSignal);
      if (first.done) {
        throw Object.assign(new Error("The provider returned an empty response."), { status: 502 });
      }

      cooldowns.delete(target.key);
      const stream = buildStream({
        iterator,
        first,
        signal: attempt.signal,
        outerSignal,
        onDone: cleanupAbort,
      });

      return { ok: true, target, fallbackCount, stream, mode: "single", councillors: [] };
    } catch (error) {
      cleanupAbort();
      attempt.abort();
      if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };

      const status = statusOf(error);
      const detail = providerDetail(error);
      failures.push({ target, status, detail });
      recordCooldown(target, error, status);
      fallbackCount++;
      console.error(`[ai] ${target.key} failed (${status ?? "network"}): ${detail}`);
    }
  }

  return { ok: false, ...allFailedError(failures) };
}

function allFailedError(failures: Array<{ status?: number; detail: string }>): { status: number; error: string } {
  const statuses = new Set(failures.map((failure) => failure.status));
  if (statuses.has(429) || statuses.has(402)) {
    return {
      status: 429,
      error: "All free AI models reached their rate limit or quota for now. Try again later.",
    };
  }
  if (
    failures.length > 0 &&
    [...statuses].every((status) => status === 401 || status === 403 || status === 404)
  ) {
    return {
      status: 502,
      error: "The AI provider keys or model IDs were rejected. Check your API keys and model names in .env.local.",
    };
  }
  const last = failures[failures.length - 1];
  return {
    status: 502,
    error: `The AI providers could not answer right now${last?.detail ? `: ${last.detail}` : "."}`,
  };
}

function noProvidersError(): { ok: false; status: number; error: string } {
  return {
    ok: false,
    status: 503,
    error:
      "No AI provider is configured. Add at least one API key to .env.local (e.g. TOKENHARBOR_API_KEY, GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY or BEATAPI_API_KEY).",
  };
}

function cooldownError(targets: Target[], now: number): { ok: false; status: number; error: string } {
  const waits: number[] = [];
  for (const target of targets) {
    const own = cooldowns.get(target.key);
    if (own && own.until > now) waits.push(own.until);
    if (target.sharedCooldown) {
      const shared = cooldowns.get(`provider:${target.providerId}`);
      if (shared && shared.until > now) waits.push(shared.until);
    }
  }
  const soonest = waits.length > 0 ? Math.min(...waits) : now + 60_000;
  const minutes = Math.max(1, Math.ceil((soonest - now) / 60_000));
  return {
    ok: false,
    status: 429,
    error: `All AI models are cooling down after hitting free-tier limits. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
  };
}

function openAiClient(target: Target): OpenAI {
  return new OpenAI({
    apiKey: target.apiKey,
    baseURL: target.baseURL,
    defaultHeaders: target.headers,
    // Failover is handled by the router; avoid SDK retries delaying it.
    maxRetries: 0,
  });
}

const HISTORY_LIMITS: Record<PowerMode, { maxMessages: number; maxChars: number }> = {
  low: { maxMessages: 8, maxChars: 8_000 },
  medium: { maxMessages: 16, maxChars: 16_000 },
  high: { maxMessages: 24, maxChars: 28_000 },
  max: { maxMessages: 30, maxChars: 40_000 },
  ultra: { maxMessages: 30, maxChars: 60_000 },
};

function trimMessages(
  messages: ChatMessage[],
  limits: { maxMessages: number; maxChars: number }
): ChatMessage[] {
  const recent = messages.slice(-limits.maxMessages);
  const kept: ChatMessage[] = [];
  let chars = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    const len = recent[i].content.length;
    // Always keep the newest message, even if it alone exceeds the budget.
    if (i < recent.length - 1 && chars + len > limits.maxChars) break;
    kept.unshift(recent[i]);
    chars += len;
  }
  while (kept.length > 1 && kept[0].role === "assistant") kept.shift();
  return kept;
}

function streamText(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
}

type CouncillorResult =
  | { ok: true; target: Target; text: string }
  | { ok: false; target: Target; status?: number; detail: string };

async function runCouncillor(
  target: Target,
  messages: ChatMessage[],
  maxTokens: number,
  outerSignal: AbortSignal
): Promise<CouncillorResult> {
  const attempt = new AbortController();
  const forwardAbort = () => attempt.abort();
  outerSignal.addEventListener("abort", forwardAbort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    attempt.abort();
  }, COUNCILLOR_TIMEOUT_MS);

  try {
    const completion = await openAiClient(target).chat.completions.create(
      {
        model: target.model,
        messages: [{ role: "system", content: COUNCILLOR_PROMPT }, ...messages],
        max_tokens: maxTokens,
        ...(target.extraBody ? { extra_body: target.extraBody } : {}),
      },
      { signal: attempt.signal }
    );
    const raw = completion.choices?.[0]?.message as
      | { content?: string | null; reasoning_content?: string | null; reasoning?: string | null }
      | undefined;
    const text = (raw?.content || raw?.reasoning_content || raw?.reasoning || "").trim();
    if (!text) {
      throw Object.assign(new Error("The provider returned an empty response."), { status: 502 });
    }
    cooldowns.delete(target.key);
    return { ok: true, target, text };
  } catch (error) {
    if (outerSignal.aborted) return { ok: false, target, status: 499, detail: "Request cancelled." };
    const err = timedOut
      ? Object.assign(new Error("Provider timed out before answering."), { status: 408 })
      : error;
    const status = statusOf(err);
    const detail = providerDetail(err);
    recordCooldown(target, err, status);
    console.error(`[ai] councillor ${target.key} failed (${status ?? "network"}): ${detail}`);
    return { ok: false, target, status, detail };
  } finally {
    clearTimeout(timer);
    outerSignal.removeEventListener("abort", forwardAbort);
  }
}

function pickCouncillors(ready: Target[], lead: Target, count: number): Target[] {
  if (count <= 0) return [];
  const picked: Target[] = [];
  const usedKeys = new Set<string>([lead.key]);
  const seenProviders = new Set<string>([lead.providerId]);

  // First pass: one model from each other provider, spreading free quotas.
  for (const target of ready) {
    if (picked.length >= count) break;
    if (usedKeys.has(target.key) || seenProviders.has(target.providerId)) continue;
    usedKeys.add(target.key);
    seenProviders.add(target.providerId);
    picked.push(target);
  }
  // Second pass: fill leftover seats with other models (e.g. second Token Harbor model).
  for (const target of ready) {
    if (picked.length >= count) break;
    if (usedKeys.has(target.key)) continue;
    usedKeys.add(target.key);
    picked.push(target);
  }
  return picked;
}

async function startCouncilStream(
  messages: ChatMessage[],
  outerSignal: AbortSignal,
  power: PowerMode,
  preferred?: string
): Promise<ChatStart> {
  const config = POWER_CONFIG[power];
  const trimmed = trimMessages(messages, HISTORY_LIMITS[power]);
  const targets = readTargets();
  if (targets.length === 0) return noProvidersError();

  const now = Date.now();
  const ready = prioritizeTargets(targets.filter((target) => isReady(target, now)), preferred);
  if (ready.length === 0) return cooldownError(targets, now);

  let fallbackCount = 0;
  const failures: Array<{ target: Target; status?: number; detail: string }> = [];
  const leadTarget = ready[0];
  const councillorTargets = pickCouncillors(ready, leadTarget, config.councilSize);
  if (councillorTargets.length === 0) {
    return startSingleStream(trimmed, outerSignal, config.maxTokens, preferred);
  }

  const used = new Set<string>([leadTarget.key, ...councillorTargets.map((target) => target.key)]);
  const drafts: Array<{ target: Target; text: string }> = [];
  const collect = (results: CouncillorResult[]) => {
    for (const result of results) {
      if (result.ok) {
        drafts.push({ target: result.target, text: result.text });
      } else {
        fallbackCount++;
        failures.push({ target: result.target, status: result.status, detail: result.detail });
      }
    }
  };

  // Wave 1: councillors answer in parallel.
  const firstWave = await Promise.all(
    councillorTargets.map((target) => runCouncillor(target, trimmed, config.councillorTokens, outerSignal))
  );
  collect(firstWave);
  if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };

  // Backfill any failed seats with the next ready models from the pool.
  for (const target of ready) {
    if (drafts.length >= config.councilSize) break;
    if (used.has(target.key) || !isReady(target, Date.now())) continue;
    used.add(target.key);
    const result = await runCouncillor(target, trimmed, config.councillorTokens, outerSignal);
    collect([result]);
    if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };
  }

  if (drafts.length === 0) return { ok: false, ...allFailedError(failures) };

  const councillors: Councillor[] = drafts.map((draft) => ({
    providerId: draft.target.providerId,
    providerLabel: draft.target.providerLabel,
    model: draft.target.model,
  }));

  if (drafts.length === 1) {
    return {
      ok: true,
      target: drafts[0].target,
      fallbackCount,
      stream: streamText(drafts[0].text),
      mode: "council",
      councillors,
    };
  }

  const draftBlock = drafts
    .map(
      (draft, index) =>
        `### Draft ${index + 1} from ${draft.target.providerLabel} (${draft.target.model})\n${draft.text.slice(0, MAX_DRAFT_CHARS)}`
    )
    .join("\n\n");
  const leadMessages: ChatMessage[] = [
    ...trimmed,
    {
      role: "user",
      content: `Here are ${drafts.length} independent draft answers to my latest message:\n\n${draftBlock}\n\nWrite the single best final answer to my latest message now. Do not mention the drafts or the council.`,
    },
  ];
  const leadSystem = `${SYSTEM_PROMPT}\n\n${LEAD_PROMPT}`;

  // Lead candidates: best ready model first. If it is cooling down or fails,
  // try the next ready model, then ultimately return the best draft directly.
  const leadCandidates = [leadTarget, ...ready].filter(
    (target, index, all) => all.findIndex((item) => item.key === target.key) === index
  );

  for (const candidate of leadCandidates) {
    if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };
    if (!isReady(candidate, Date.now())) continue;

    const attempt = new AbortController();
    const forwardAbort = () => attempt.abort();
    outerSignal.addEventListener("abort", forwardAbort, { once: true });
    const cleanupAbort = () => outerSignal.removeEventListener("abort", forwardAbort);

    try {
      const completion = await openAiClient(candidate).chat.completions.create(
        {
          model: candidate.model,
          messages: [{ role: "system", content: leadSystem }, ...leadMessages],
          max_tokens: config.maxTokens,
          stream: true,
          ...(candidate.extraBody ? { extra_body: candidate.extraBody } : {}),
        },
        { signal: attempt.signal }
      );
      const iterator = completion[Symbol.asyncIterator]() as StreamIterator;
      const first = await withTimeout(iterator.next(), LEAD_FIRST_CHUNK_TIMEOUT_MS, outerSignal);
      if (first.done) {
        throw Object.assign(new Error("The provider returned an empty response."), { status: 502 });
      }
      cooldowns.delete(candidate.key);
      const stream = buildStream({ iterator, first, signal: attempt.signal, outerSignal, onDone: cleanupAbort });
      return { ok: true, target: candidate, fallbackCount, stream, mode: "council", councillors };
    } catch (error) {
      cleanupAbort();
      attempt.abort();
      if (outerSignal.aborted) return { ok: false, status: 499, error: "Request cancelled." };
      const status = statusOf(error);
      const detail = providerDetail(error);
      fallbackCount++;
      failures.push({ target: candidate, status, detail });
      recordCooldown(candidate, error, status);
      console.error(`[ai] council lead ${candidate.key} failed (${status ?? "network"}): ${detail}`);
    }
  }

  console.error("[ai] council synthesis failed; returning best draft directly");
  return {
    ok: true,
    target: drafts[0].target,
    fallbackCount,
    stream: streamText(drafts[0].text),
    mode: "council",
    councillors,
  };
}

export async function startChatStream(
  messages: ChatMessage[],
  outerSignal: AbortSignal,
  power: PowerMode = DEFAULT_POWER,
  preferred?: string
): Promise<ChatStart> {
  const config = POWER_CONFIG[power];
  if (config.councilSize > 0 && (env("AI_COUNCIL") ?? "on").toLowerCase() !== "off") {
    return startCouncilStream(messages, outerSignal, power, preferred);
  }
  return startSingleStream(trimMessages(messages, HISTORY_LIMITS[power]), outerSignal, config.maxTokens, preferred);
}
