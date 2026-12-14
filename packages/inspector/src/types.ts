// Result schema for Sunspell Voice Latency Inspector.
// Every published number must be traceable to a Run file in this shape.

export const RUN_SCHEMA = "sunspell.run/0.3";

export type SuiteKind = "llm" | "tts" | "stt" | "chain" | "turn";

export interface StageConfig {
  provider: string;
  model: string;
  /** TTS only: provider voice identifier. */
  voice?: string;
  /** Override the provider base URL (e.g. any OpenAI-compatible endpoint). */
  baseUrl?: string;
  /** Environment variable holding the API key. Defaults to the adapter's. */
  apiKeyEnv?: string;
  /** Extra provider request fields, recorded verbatim in the result. */
  options?: Record<string, unknown>;
}

export interface SuiteConfig {
  id: string;
  kind: SuiteKind;
  /** Built-in input id (see inputs.ts) or literal text. */
  input: string;
  /** For kind "llm" or "tts": the single stage. */
  provider?: string;
  model?: string;
  voice?: string;
  baseUrl?: string;
  apiKeyEnv?: string;
  options?: Record<string, unknown>;
  /** For kind "chain" and "turn". */
  llm?: StageConfig;
  tts?: StageConfig;
  /** For kind "turn": the speech-to-text stage that hears the caller. */
  stt?: StageConfig;
  /**
   * For kind "stt" and "turn": the speech clip to transcribe. Either `audio`, a path to a
   * 16-bit mono PCM WAV file (relative to the config file), or `speech`, a
   * text-to-speech stage that synthesises `input` once before the runs start.
   */
  audio?: string;
  speech?: StageConfig;
  /** For kind "stt" and "turn": optional language hint, e.g. "en". */
  language?: string;
}

export interface RunConfig {
  name: string;
  /** Where the measurement client runs. Declared by the operator, not detected. */
  location: { label: string; cloud?: string; region?: string };
  runs: number;
  warmup: number;
  intervalMs: number;
  timeoutMs: number;
  maxTokens: number;
  sampleRate: number;
  suites: SuiteConfig[];
  /** Directory of the config file, used to resolve relative paths. Not stored in run files. */
  baseDir?: string;
}

export type ErrorKind = "timeout" | "http" | "network" | "protocol" | "config";

export interface Span {
  stage: "llm" | "tts" | "stt";
  label: string;
  startMs: number;
  endMs: number;
}

export interface Sample {
  index: number;
  warmup: boolean;
  startedAt: string;
  ok: boolean;
  error?: { kind: ErrorKind; message: string; status?: number };
  /** Milliseconds, measured on the client with a monotonic clock. */
  metrics: Record<string, number>;
  /** Stage intervals relative to request start; stages may overlap. */
  spans?: Span[];
}

export interface Stats {
  n: number;
  min: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  max: number;
  mean: number;
  stdev: number;
}

export interface NetworkProbe {
  host: string;
  /** Fresh TCP + TLS handshake durations from the measurement client, ms. */
  connectMs: number[];
  medianMs: number | null;
  error?: string;
}

export interface SuiteResult {
  id: string;
  kind: SuiteKind;
  /** Config as run, with secrets never included. */
  config: SuiteConfig;
  input: {
    id: string;
    chars: number;
    /** Speech-to-text suites: the clip that was sent. */
    audio?: { source: "file" | "synthesized" | "simulated"; ms: number; sampleRate: number; sha256: string };
  };
  simulated: boolean;
  network: NetworkProbe[];
  samples: Sample[];
  attempted: number;
  succeeded: number;
  successRate: number;
  errors: Record<string, number>;
  summary: Record<string, Stats>;
}

export interface Run {
  schema: typeof RUN_SCHEMA;
  id: string;
  name: string;
  tool: { name: string; version: string; commit: string | null };
  startedAt: string;
  finishedAt: string;
  /** True when any suite used the mock provider. Simulated data is not a benchmark. */
  simulated: boolean;
  environment: {
    location: RunConfig["location"];
    node: string;
    platform: string;
    arch: string;
  };
  settings: Omit<RunConfig, "suites" | "name" | "location" | "baseDir">;
  suites: SuiteResult[];
}
