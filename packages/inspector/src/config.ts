import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { llmAdapters, sttAdapters, ttsAdapters } from "./providers/index.ts";
import type { RunConfig, StageConfig, SuiteConfig } from "./types.ts";

export const DEFAULTS = {
  runs: 20,
  warmup: 2,
  intervalMs: 500,
  timeoutMs: 20000,
  maxTokens: 120,
  sampleRate: 24000,
};

/** Hard ceiling so a typo cannot turn into a large provider bill. */
export const MAX_REQUESTS_PER_RUN = 2000;

export class ConfigError extends Error {}

const REGISTRIES = { llm: llmAdapters, tts: ttsAdapters, stt: sttAdapters };

function stage(kind: "llm" | "tts" | "stt", s: Partial<StageConfig> | undefined, where: string): StageConfig {
  if (!s || typeof s.provider !== "string") throw new ConfigError(`${where}: "provider" is required`);
  const registry: Record<string, unknown> = REGISTRIES[kind];
  if (!registry[s.provider])
    throw new ConfigError(`${where}: unknown ${kind} provider "${s.provider}" (known: ${Object.keys(registry).join(", ")})`);
  if (typeof s.model !== "string" || !s.model)
    throw new ConfigError(`${where}: "model" is required — pin an exact model id, never a floating alias`);
  if (kind === "tts" && s.provider !== "deepgram" && s.provider !== "mock" && !s.voice)
    throw new ConfigError(`${where}: "voice" is required for ${s.provider}`);
  return s as StageConfig;
}

export function validateConfig(raw: unknown): RunConfig {
  if (!raw || typeof raw !== "object") throw new ConfigError("config must be a JSON object");
  const c = raw as Partial<RunConfig>;
  if (!Array.isArray(c.suites) || c.suites.length === 0) throw new ConfigError('"suites" must be a non-empty array');
  const cfg: RunConfig = {
    name: typeof c.name === "string" ? c.name : "Untitled run",
    location: c.location?.label ? c.location : { label: "undeclared" },
    ...DEFAULTS,
    ...Object.fromEntries(Object.keys(DEFAULTS).filter((k) => typeof (c as any)[k] === "number").map((k) => [k, (c as any)[k]])),
    suites: [],
  };
  if (cfg.runs < 1 || cfg.warmup < 0) throw new ConfigError('"runs" must be >= 1 and "warmup" >= 0');
  const ids = new Set<string>();
  c.suites.forEach((s: SuiteConfig, i) => {
    const where = `suites[${i}]`;
    if (!s.id) throw new ConfigError(`${where}: "id" is required`);
    if (ids.has(s.id)) throw new ConfigError(`${where}: duplicate id "${s.id}"`);
    ids.add(s.id);
    if (typeof s.input !== "string" || !s.input) throw new ConfigError(`${where}: "input" is required`);
    if (s.kind === "llm" || s.kind === "tts") stage(s.kind, s, where);
    else if (s.kind === "stt") {
      stage("stt", s, where);
      if (s.audio !== undefined && typeof s.audio !== "string") throw new ConfigError(`${where}: "audio" must be a path to a WAV file`);
      if (s.audio && s.speech) throw new ConfigError(`${where}: give "audio" or "speech", not both`);
      if (s.speech) stage("tts", s.speech, `${where}.speech`);
      if (!s.audio && !s.speech && s.provider !== "mock")
        throw new ConfigError(`${where}: speech-to-text needs a clip: "audio" (a 16-bit mono WAV file) or "speech" (a text-to-speech stage that reads the input aloud)`);
    } else if (s.kind === "turn") {
      stage("stt", s.stt, `${where}.stt`);
      stage("llm", s.llm, `${where}.llm`);
      stage("tts", s.tts, `${where}.tts`);
      if (s.audio !== undefined && typeof s.audio !== "string") throw new ConfigError(`${where}: "audio" must be a path to a WAV file`);
      if (s.audio && s.speech) throw new ConfigError(`${where}: give "audio" or "speech", not both`);
      if (s.speech) stage("tts", s.speech, `${where}.speech`);
      if (!s.audio && !s.speech && s.stt?.provider !== "mock")
        throw new ConfigError(`${where}: a voice turn needs the caller's speech: "audio" (a 16-bit mono WAV file) or "speech" (a text-to-speech stage that reads the input aloud)`);
    } else if (s.kind === "chain") {
      stage("llm", s.llm, `${where}.llm`);
      stage("tts", s.tts, `${where}.tts`);
    } else throw new ConfigError(`${where}: "kind" must be llm, tts, stt, chain or turn`);
    cfg.suites.push(s);
  });
  const requests = countRequests(cfg);
  if (requests > MAX_REQUESTS_PER_RUN)
    throw new ConfigError(`this config would send ${requests} provider requests; the safety limit is ${MAX_REQUESTS_PER_RUN}`);
  return cfg;
}

export function loadConfig(path: string): RunConfig {
  return { ...validateConfig(JSON.parse(readFileSync(path, "utf8"))), baseDir: dirname(path) };
}

/** Number of billable provider requests a config will make, including synthesising speech clips. */
export function countRequests(cfg: Pick<RunConfig, "runs" | "warmup" | "suites">): number {
  return cfg.suites.reduce(
    (n, s) =>
      n + (cfg.runs + cfg.warmup) * (s.kind === "turn" ? 3 : s.kind === "chain" ? 2 : 1) + ((s.kind === "stt" || s.kind === "turn") && s.speech ? 1 : 0),
    0,
  );
}
