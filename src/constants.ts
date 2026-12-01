/** Provider ids in Pi. `orvix-coding` bills plans, `orvix` bills Orvix Credits. */
export const PROVIDER_ID = "orvix-coding";
export const PROVIDER_NAME = "Orvix Coding";
export const GENERAL_PROVIDER_ID = "orvix";

/**
 * OpenAI-compatible Coding Plan alias. Pi appends `/chat/completions`, which
 * lands on `POST /coding/v1/chat/completions` (scope `coding:invoke`).
 * `ORVIX_CODING_BASE_URL` overrides it for local probes.
 */
export const DEFAULT_BASE_URL = "https://api.orvix.id/coding/v1";
export const BASE_URL_ENV = "ORVIX_CODING_BASE_URL";
export const API_KEY_ENV = "ORVIX_CODING_API_KEY";

export interface Route {
  id: string;
  name: string;
  baseUrl: string;
  baseUrlEnv: string;
  apiKeyEnv: string;
}

/**
 * Both Orvix endpoints. `/coding/v1` (scope `coding:invoke`) bills Coding Plan,
 * AI Plan and campaigns; `/v1` (scope `ai:invoke`) bills Orvix Credits and
 * Token Plans. The same model under the wrong provider bills the wrong wallet.
 */
export const ROUTES: readonly Route[] = [
  { id: PROVIDER_ID, name: PROVIDER_NAME, baseUrl: DEFAULT_BASE_URL, baseUrlEnv: BASE_URL_ENV, apiKeyEnv: API_KEY_ENV },
  {
    id: GENERAL_PROVIDER_ID,
    name: "Orvix",
    baseUrl: "https://api.orvix.id/v1",
    baseUrlEnv: "ORVIX_BASE_URL",
    apiKeyEnv: "ORVIX_API_KEY",
  },
];

/** Coding also accepts the general key, as the OpenCode plugin does; one key can carry both scopes. */
export function credentialEnvNames(route: Route): string[] {
  return route.id === PROVIDER_ID ? [route.apiKeyEnv, "ORVIX_API_KEY"] : [route.apiKeyEnv];
}

/** The first credential variable that is set, else the route's own (so the error names it). */
export function credentialEnv(route: Route): string {
  return credentialEnvNames(route).find((name) => process.env[name]) ?? route.apiKeyEnv;
}

/** Observability-only headers. Orvix records the client name and version and uses them for nothing else. */
export const CLIENT_HEADER = "x-orvix-coding-client";
export const CLIENT_VERSION_HEADER = "x-orvix-coding-client-version";
export const CLIENT_NAME = "pi";
export const PLUGIN_VERSION = "0.2.1";

export const MODEL_PREFIX = "orvix/";

export type Effort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export interface KnownModel {
  name: string;
  output: number;
  image: boolean;
  efforts?: readonly Effort[];
}

/**
 * Context window used for every model until `/coding/v1/models` reports one.
 * Too high and requests fail upstream; too low and Pi compacts early,
 * which also throws the prompt cache away.
 */
export const DEFAULT_CONTEXT = 200_000;
export const DEFAULT_OUTPUT = 32_768;

// Reasoning profiles verified against the live API (last verified
// 2026-11-09). Orvix forwards `reasoning_effort` upstream, so a value the
// upstream rejects surfaces as a 502: only list efforts a model accepts.
const FULL: readonly Effort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
const MUSE: readonly Effort[] = ["minimal", "low", "medium", "high", "xhigh"];
const LUNA: readonly Effort[] = ["none", "low", "medium", "high", "xhigh", "max"];
const LADDER4: readonly Effort[] = ["none", "low", "high", "max"];
const LADDER3: readonly Effort[] = ["none", "low", "high"];

/**
 * Coding lineup, synced with the managed catalogue on 2026-11-24.
 * `/models` stays authoritative for which ids exist; these entries supply
 * output ceilings, image input and reasoning profiles, and the offline
 * fallback list (`orvix-coding` gets this lineup, `orvix` gets every entry).
 */
export const CODING_MODELS: Record<string, KnownModel> = {
  "deepseek-v4.1-flash": { name: "DeepSeek V4.1 Flash", output: 131_072, image: true, efforts: LADDER4 },
  "deepseek-v4-flash": { name: "DeepSeek V4 Flash", output: 384_000, image: false },
  "deepseek-v4-pro": { name: "DeepSeek V4 Pro", output: 384_000, image: false, efforts: LADDER4 },
  "glm-5.2": { name: "GLM 5.2", output: 32_768, image: false, efforts: FULL },
  "glm-5.3-flash": { name: "GLM 5.3 Flash", output: 131_072, image: true, efforts: LADDER4 },
  "gpt-5.6-luna": { name: "GPT-5.6 Luna", output: 128_000, image: true, efforts: LUNA },
  "gpt-5.6-sol": { name: "GPT-5.6 Sol", output: 128_000, image: true, efforts: FULL },
  "gpt-5.6-terra": { name: "GPT-5.6 Terra", output: 128_000, image: true, efforts: FULL },
  "gpt-6-luna": { name: "GPT-6 Luna", output: 128_000, image: true },
  "gpt-6-sol": { name: "GPT-6 Sol", output: 128_000, image: true },
  hy3: { name: "Hy3", output: 32_768, image: false },
  "mimo-v2.6-pro": { name: "MiMo V2.6 Pro", output: 128_000, image: false, efforts: LADDER3 },
  "minimax-m3": { name: "MiniMax M3", output: 32_768, image: false },
  "muse-spark-1.3": { name: "Muse Spark 1.3", output: 80_000, image: true, efforts: MUSE },
  "qwen-3.8-flash": { name: "Qwen 3.8 Flash", output: 65_536, image: false },
  "qwen-3.8-max": { name: "Qwen 3.8 Max", output: 32_768, image: true },
};

/** General API (`/v1`) only, synced with the managed catalogue on 2026-11-24. */
const GENERAL_ONLY_MODELS: Record<string, KnownModel> = {
  "claude-fable-5.1": { name: "Claude Fable 5.1", output: 128_000, image: true },
  "claude-haiku-5.5": { name: "Claude Haiku 5.5", output: 32_768, image: true },
  "claude-opus-5": { name: "Claude Opus 5", output: 65_536, image: true },
  "claude-opus-5.5": { name: "Claude Opus 5.5", output: 128_000, image: true },
  "claude-sonnet-5": { name: "Claude Sonnet 5", output: 32_768, image: true },
  "claude-sonnet-5.5": { name: "Claude Sonnet 5.5", output: 32_768, image: true },
  "deepseek-v4.1-flash-uncensored": { name: "DeepSeek V4.1 Flash (Uncensored)", output: 131_072, image: false },
  "gemini-3.7-flash": { name: "Gemini 3.7 Flash", output: 32_000, image: true },
  "gemini-3.8-flash": { name: "Gemini 3.8 Flash", output: 32_000, image: true },
  "gemini-4-argon": { name: "Gemini 4 Argon", output: 65_536, image: true },
  "glm-5.3-flash-uncensored": { name: "GLM 5.3 Flash (Uncensored)", output: 131_072, image: false },
  "gpt-6-astra": { name: "GPT-6 Astra", output: 128_000, image: true },
  "gpt-6-astra-fast": { name: "GPT-6 Astra Fast", output: 128_000, image: true },
  "grok-4.7": { name: "Grok 4.7", output: 32_768, image: true, efforts: LADDER3 },
  jev: { name: "Jev", output: 32_000, image: false },
  "kimi-k3": { name: "Kimi K3", output: 16_384, image: false, efforts: LADDER3 },
  "mimo-v2.6-flash": { name: "MiMo V2.6 Flash", output: 32_768, image: true, efforts: LADDER3 },
  "minimax-m3.1-flash": { name: "MiniMax M3.1 Flash", output: 32_768, image: false, efforts: LADDER3 },
  "muse-wonder-1.0": { name: "Muse Wonder 1.0", output: 32_768, image: true },
  "nemotron-3-ultra-550b": { name: "Nemotron 3 Ultra 550B", output: 32_768, image: false },
  "qwen-3.8-omni-flash": { name: "Qwen 3.8 Omni Flash", output: 32_768, image: true },
};

export const KNOWN_MODELS: Record<string, KnownModel> = { ...CODING_MODELS, ...GENERAL_ONLY_MODELS };

/** Ids a provider falls back to when `/models` cannot be read. */
export function fallbackModelIDs(providerID: string): string[] {
  return Object.keys(providerID === PROVIDER_ID ? CODING_MODELS : KNOWN_MODELS);
}
