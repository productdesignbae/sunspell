import { performance } from "node:perf_hooks";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AudibleDetector, pcmToWav, readWav } from "./audio.ts";
import { ProviderError, toProviderError } from "./http.ts";
import { resolveInput, SYSTEM_PROMPT } from "./inputs.ts";
import { probeHost } from "./netprobe.ts";
import { llmAdapters, sttAdapters, ttsAdapters } from "./providers/index.ts";
import type { LlmAdapter, SttAdapter, TtsAdapter } from "./providers/index.ts";
import { summarize } from "./stats.ts";
import { RUN_SCHEMA } from "./types.ts";
import type { NetworkProbe, Run, RunConfig, Sample, Span, StageConfig, SuiteConfig, SuiteResult } from "./types.ts";

export const VERSION = "0.1.0";

const round = (x: number) => Math.round(x * 100) / 100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** End of the first speakable sentence, the earliest point a TTS request can start. */
const FIRST_SENTENCE = /^[\s\S]{8,}?[.!?](?=\s|$)/;

type Env = Record<string, string | undefined>;

function apiKey(adapter: { id: string; envKey: string | null }, stage: StageConfig, env: Env): string {
  const name = stage.apiKeyEnv ?? adapter.envKey;
  if (!name) return "";
  const key = env[name];
  if (!key) throw new ProviderError("config", `missing API key: set the ${name} environment variable`);
  // "proxy": a gateway in front of the client adds the credential, so send none.
  return key === "proxy" ? "" : key;
}

interface Measured {
  metrics: Record<string, number>;
  spans: Span[];
}

async function measureLlm(a: LlmAdapter, s: StageConfig, prompt: string, cfg: RunConfig, env: Env, signal: AbortSignal): Promise<Measured> {
  const key = apiKey(a, s, env);
  let text = "";
  let ttft: number | null = null;
  let firstSentence: number | null = null;
  const t0 = performance.now();
  await a.stream(
    { model: s.model, prompt, system: SYSTEM_PROMPT, maxTokens: cfg.maxTokens, apiKey: key, baseUrl: s.baseUrl, options: s.options, signal },
    (delta) => {
      const now = performance.now() - t0;
      ttft ??= now;
      text += delta;
      if (firstSentence === null && FIRST_SENTENCE.test(text)) firstSentence = now;
    },
  );
  const total = performance.now() - t0;
  if (ttft === null) throw new ProviderError("protocol", "stream ended without any text");
  const metrics: Record<string, number> = { ttft_ms: round(ttft), total_ms: round(total), output_chars: text.length };
  if (firstSentence !== null) metrics["first_sentence_ms"] = round(firstSentence);
  return { metrics, spans: [{ stage: "llm", label: "LLM", startMs: 0, endMs: round(total) }] };
}

async function measureTts(a: TtsAdapter, s: StageConfig, text: string, cfg: RunConfig, env: Env, signal: AbortSignal): Promise<Measured> {
  const key = apiKey(a, s, env);
  const detector = new AudibleDetector(cfg.sampleRate);
  let bytes = 0;
  let ttfb: number | null = null;
  let audible: number | null = null;
  const t0 = performance.now();
  await a.stream(
    { model: s.model, voice: s.voice ?? "", text, sampleRate: cfg.sampleRate, apiKey: key, baseUrl: s.baseUrl, options: s.options, signal },
    (pcm) => {
      const now = performance.now() - t0;
      ttfb ??= now;
      bytes += pcm.byteLength;
      if (audible === null && detector.push(pcm)) audible = now;
    },
  );
  const total = performance.now() - t0;
  if (ttfb === null) throw new ProviderError("protocol", "stream ended without any audio");
  const audioMs = (bytes / 2 / cfg.sampleRate) * 1000;
  const metrics: Record<string, number> = { ttfb_ms: round(ttfb), total_ms: round(total), audio_ms: round(audioMs) };
  if (audible !== null) metrics["ttfa_audible_ms"] = round(audible);
  if (audioMs > 0) metrics["rtf"] = round(total / audioMs);
  return { metrics, spans: [{ stage: "tts", label: "TTS", startMs: 0, endMs: round(total) }] };
}

interface Clip {
  wav: Uint8Array<ArrayBuffer>;
  audio: NonNullable<SuiteResult["input"]["audio"]>;
}

/** Simulated clip for the mock provider: 60 ms of tone per character of input. */
function simulatedClip(text: string): Uint8Array<ArrayBuffer> {
  const rate = 16000;
  const pcm = new Int16Array(Math.round((text.length * 60 * rate) / 1000));
  for (let i = 0; i < pcm.length; i++) pcm[i] = Math.round(6000 * Math.sin((i * 2 * Math.PI * 180) / rate));
  return pcmToWav(new Uint8Array(pcm.buffer), rate);
}

/**
 * The speech clip a speech-to-text suite sends, prepared once before the runs
 * so every request transcribes identical audio. Its hash goes in the run file.
 */
async function prepareClip(suite: SuiteConfig, text: string, cfg: RunConfig, env: Env): Promise<Clip> {
  let wav: Uint8Array<ArrayBuffer>;
  let source: Clip["audio"]["source"];
  if (suite.audio) {
    try {
      wav = new Uint8Array(readFileSync(resolve(cfg.baseDir ?? ".", suite.audio)));
    } catch (e) {
      throw new ProviderError("config", `cannot read audio file "${suite.audio}": ${(e as Error).message}`);
    }
    source = "file";
  } else if (suite.speech) {
    const tts = ttsAdapters[suite.speech.provider]!;
    const key = apiKey(tts, suite.speech, env);
    const chunks: Uint8Array[] = [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      await tts.stream(
        { model: suite.speech.model, voice: suite.speech.voice ?? "", text, sampleRate: cfg.sampleRate, apiKey: key, baseUrl: suite.speech.baseUrl, options: suite.speech.options, signal: controller.signal },
        (pcm) => chunks.push(pcm),
      );
    } finally {
      clearTimeout(timer);
    }
    const pcm = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
    chunks.reduce((o, c) => (pcm.set(c, o), o + c.byteLength), 0);
    if (!pcm.byteLength) throw new ProviderError("protocol", "speech synthesis for the test clip returned no audio");
    wav = pcmToWav(pcm, cfg.sampleRate);
    source = tts.simulated ? "simulated" : "synthesized";
  } else {
    wav = simulatedClip(text);
    source = "simulated";
  }
  let info: ReturnType<typeof readWav>;
  try {
    info = readWav(wav);
  } catch (e) {
    throw new ProviderError("config", `audio clip: ${(e as Error).message}`);
  }
  const sha256 = createHash("sha256").update(wav).digest("hex");
  return { wav, audio: { source, ms: round(info.ms), sampleRate: info.sampleRate, sha256 } };
}

async function measureStt(a: SttAdapter, suite: SuiteConfig, clip: Clip, env: Env, signal: AbortSignal): Promise<Measured> {
  const key = apiKey(a, suite as StageConfig, env);
  const t0 = performance.now();
  const transcript = await a.transcribe({ model: suite.model!, wav: clip.wav, language: suite.language, apiKey: key, baseUrl: suite.baseUrl, options: suite.options, signal });
  const total = performance.now() - t0;
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  if (!words) throw new ProviderError("protocol", "empty transcript");
  return {
    metrics: { transcript_ms: round(total), audio_ms: clip.audio.ms, rtf: round(total / clip.audio.ms), transcript_words: words },
    spans: [{ stage: "stt", label: "Speech to text", startMs: 0, endMs: round(total) }],
  };
}

interface Reply {
  ttft: number;
  ttsStart: number;
  firstByte: number;
  audible: number | null;
  llmTotal: number;
  ttsEnd: number;
}

/**
 * LLM -> TTS reply on the caller's clock `t0`. The TTS request starts as soon
 * as the LLM has produced its first complete sentence, while the LLM keeps
 * streaming, so the two stages overlap. All returned times are relative to `t0`.
 */
async function streamReply(llmStage: StageConfig, ttsStage: StageConfig, prompt: string, t0: number, cfg: RunConfig, env: Env, signal: AbortSignal): Promise<Reply> {
  const llm = llmAdapters[llmStage.provider]!;
  const tts = ttsAdapters[ttsStage.provider]!;
  const llmKey = apiKey(llm, llmStage, env);
  const ttsKey = apiKey(tts, ttsStage, env);
  const detector = new AudibleDetector(cfg.sampleRate);
  let text = "";
  let ttft: number | null = null;
  let ttsStart: number | null = null;
  let firstByte: number | null = null;
  let audible: number | null = null;
  let ttsDone: Promise<void> | null = null;

  const startTts = (sentence: string) => {
    ttsStart = performance.now() - t0;
    ttsDone = tts.stream(
      { model: ttsStage.model, voice: ttsStage.voice ?? "", text: sentence, sampleRate: cfg.sampleRate, apiKey: ttsKey, baseUrl: ttsStage.baseUrl, options: ttsStage.options, signal },
      (pcm) => {
        const now = performance.now() - t0;
        firstByte ??= now;
        if (audible === null && detector.push(pcm)) audible = now;
      },
    );
    ttsDone.catch(() => {}); // surfaced by the await below
  };

  await llm.stream(
    { model: llmStage.model, prompt, system: SYSTEM_PROMPT, maxTokens: cfg.maxTokens, apiKey: llmKey, baseUrl: llmStage.baseUrl, options: llmStage.options, signal },
    (delta) => {
      ttft ??= performance.now() - t0;
      text += delta;
      if (ttsStart === null) {
        const m = FIRST_SENTENCE.exec(text);
        if (m) startTts(m[0].trim());
      }
    },
  );
  const llmTotal = performance.now() - t0;
  if (ttft === null) throw new ProviderError("protocol", "LLM stream ended without any text");
  if (ttsStart === null) startTts(text.trim()); // reply had no sentence punctuation
  await ttsDone;
  const ttsEnd = performance.now() - t0;
  if (firstByte === null) throw new ProviderError("protocol", "TTS stream ended without any audio");
  return { ttft, ttsStart: ttsStart!, firstByte, audible, llmTotal, ttsEnd };
}

/**
 * LLM -> TTS response chain. `response_ms` is measured directly from the
 * single request-start clock; it is not a sum of stage medians.
 */
async function measureChain(suite: SuiteConfig, prompt: string, cfg: RunConfig, env: Env, signal: AbortSignal): Promise<Measured> {
  const t0 = performance.now();
  const r = await streamReply(suite.llm!, suite.tts!, prompt, t0, cfg, env, signal);
  const metrics: Record<string, number> = {
    llm_ttft_ms: round(r.ttft),
    llm_first_sentence_ms: round(r.ttsStart),
    tts_ttfb_ms: round(r.firstByte - r.ttsStart),
    response_ms: round(r.firstByte),
    llm_total_ms: round(r.llmTotal),
  };
  if (r.audible !== null) metrics["response_audible_ms"] = round(r.audible);
  return { metrics, spans: replyTimeline(r, 0) };
}

/** Waterfall rows for a reply whose LLM request started at `llmStart`. */
function replyTimeline(r: Reply, llmStart: number): Span[] {
  return [
    { stage: "llm", label: "LLM to first token", startMs: round(llmStart), endMs: round(r.ttft) },
    { stage: "llm", label: "LLM to first sentence", startMs: round(r.ttft), endMs: round(r.ttsStart) },
    { stage: "tts", label: "TTS to first audio byte", startMs: round(r.ttsStart), endMs: round(r.firstByte) },
    ...(r.audible !== null && r.audible > r.firstByte
      ? [{ stage: "tts" as const, label: "Leading silence", startMs: round(r.firstByte), endMs: round(r.audible) }]
      : []),
    { stage: "llm", label: "LLM stream (continues)", startMs: round(llmStart), endMs: round(r.llmTotal) },
    { stage: "tts", label: "TTS stream", startMs: round(r.ttsStart), endMs: round(r.ttsEnd) },
  ];
}

/**
 * Full voice turn: speech-to-text -> LLM -> TTS on one clock. The clock starts
 * when the caller's finished utterance is sent for transcription; the
 * transcript becomes the LLM prompt; the reply is spoken as in the chain.
 * `turn_ms` and `turn_audible_ms` are measured directly, never summed.
 */
async function measureTurn(suite: SuiteConfig, clip: Clip, cfg: RunConfig, env: Env, signal: AbortSignal): Promise<Measured> {
  const stt = sttAdapters[suite.stt!.provider]!;
  const sttKey = apiKey(stt, suite.stt!, env);
  const t0 = performance.now();
  const transcript = await stt.transcribe({ model: suite.stt!.model, wav: clip.wav, language: suite.language, apiKey: sttKey, baseUrl: suite.stt!.baseUrl, options: suite.stt!.options, signal });
  const sttEnd = performance.now() - t0;
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  if (!words) throw new ProviderError("protocol", "empty transcript");
  const r = await streamReply(suite.llm!, suite.tts!, transcript.trim(), t0, cfg, env, signal);
  const metrics: Record<string, number> = {
    // Stage metrics run from that stage's own request; turn_* from speech sent.
    stt_ms: round(sttEnd),
    llm_ttft_ms: round(r.ttft - sttEnd),
    llm_first_sentence_ms: round(r.ttsStart - sttEnd),
    tts_ttfb_ms: round(r.firstByte - r.ttsStart),
    turn_ms: round(r.firstByte),
    llm_total_ms: round(r.llmTotal - sttEnd),
    audio_ms: clip.audio.ms,
    transcript_words: words,
  };
  if (r.audible !== null) metrics["turn_audible_ms"] = round(r.audible);
  return { metrics, spans: [{ stage: "stt", label: "Speech to text", startMs: 0, endMs: round(sttEnd) }, ...replyTimeline(r, sttEnd)] };
}

const REGISTRY = { llm: llmAdapters, tts: ttsAdapters, stt: sttAdapters };

function stagesOf(suite: SuiteConfig): { kind: "llm" | "tts" | "stt"; stage: StageConfig }[] {
  if (suite.kind === "turn")
    return [{ kind: "stt", stage: suite.stt! }, { kind: "llm", stage: suite.llm! }, { kind: "tts", stage: suite.tts! }];
  if (suite.kind === "chain") return [{ kind: "llm", stage: suite.llm! }, { kind: "tts", stage: suite.tts! }];
  return [{ kind: suite.kind, stage: suite as StageConfig }];
}

export interface RunOptions {
  env?: Env;
  probeNetwork?: boolean;
  onProgress?: (msg: string) => void;
}

export async function runSuite(suite: SuiteConfig, cfg: RunConfig, opts: RunOptions = {}): Promise<SuiteResult> {
  const env = opts.env ?? process.env;
  const input = resolveInput(suite.input);
  const stages = stagesOf(suite);
  const adapters = stages.map((s) => REGISTRY[s.kind][s.stage.provider]!);

  let clip: Clip | null = null;
  let clipError: ProviderError | null = null;
  if (suite.kind === "stt" || suite.kind === "turn") {
    try {
      clip = await prepareClip(suite, input.text, cfg, env);
    } catch (e) {
      clipError = toProviderError(e, false);
    }
  }
  const simulated = adapters.some((a) => a.simulated) || clip?.audio.source === "simulated";

  const network: NetworkProbe[] = [];
  if (opts.probeNetwork !== false) {
    for (const [i, a] of adapters.entries()) {
      const base = stages[i]!.stage.baseUrl ?? a.defaultBaseUrl;
      if (base && !a.simulated) network.push(await probeHost(base));
    }
  }

  const samples: Sample[] = [];
  if (clipError) {
    samples.push({ index: 0, warmup: false, startedAt: new Date().toISOString(), ok: false, metrics: {}, error: { kind: clipError.kind, message: clipError.message, ...(clipError.status ? { status: clipError.status } : {}) } });
  }
  const totalIters = clipError ? 0 : cfg.warmup + cfg.runs;
  for (let i = 0; i < totalIters; i++) {
    const warmup = i < cfg.warmup;
    const controller = new AbortController();
    let timedOut = false;
    let fatal = false;
    const timer = setTimeout(() => ((timedOut = true), controller.abort()), cfg.timeoutMs);
    const sample: Sample = { index: i - cfg.warmup, warmup, startedAt: new Date().toISOString(), ok: false, metrics: {} };
    try {
      const m =
        suite.kind === "llm"
          ? await measureLlm(adapters[0] as LlmAdapter, stages[0]!.stage, input.text, cfg, env, controller.signal)
          : suite.kind === "tts"
            ? await measureTts(adapters[0] as TtsAdapter, stages[0]!.stage, input.text, cfg, env, controller.signal)
            : suite.kind === "stt"
              ? await measureStt(adapters[0] as SttAdapter, suite, clip!, env, controller.signal)
              : suite.kind === "turn"
                ? await measureTurn(suite, clip!, cfg, env, controller.signal)
                : await measureChain(suite, input.text, cfg, env, controller.signal);
      sample.ok = true;
      sample.metrics = m.metrics;
      sample.spans = m.spans;
    } catch (e) {
      const err = toProviderError(e, timedOut);
      sample.error = { kind: err.kind, message: err.message, ...(err.status ? { status: err.status } : {}) };
      // A configuration problem (e.g. missing key) will not fix itself: stop early.
      fatal = err.kind === "config";
    } finally {
      clearTimeout(timer);
    }
    samples.push(sample);
    opts.onProgress?.(`${suite.id} ${warmup ? "warmup" : `${i - cfg.warmup + 1}/${cfg.runs}`} ${sample.ok ? "ok" : `error (${sample.error?.kind})`}`);
    if (fatal) break;
    if (i < totalIters - 1 && cfg.intervalMs > 0) await sleep(cfg.intervalMs);
  }

  const measured = samples.filter((s) => !s.warmup);
  const ok = measured.filter((s) => s.ok);
  const errors: Record<string, number> = {};
  for (const s of measured) if (s.error) errors[s.error.kind] = (errors[s.error.kind] ?? 0) + 1;
  const summary: SuiteResult["summary"] = {};
  for (const name of new Set(ok.flatMap((s) => Object.keys(s.metrics)))) {
    const st = summarize(ok.map((s) => s.metrics[name]).filter((x): x is number => x !== undefined));
    if (st) summary[name] = st;
  }
  return {
    id: suite.id,
    kind: suite.kind,
    config: suite,
    input: { id: input.id, chars: input.text.length, ...(clip ? { audio: clip.audio } : {}) },
    simulated,
    network,
    samples,
    attempted: measured.length,
    succeeded: ok.length,
    successRate: measured.length ? round(ok.length / measured.length) : 0,
    errors,
    summary,
  };
}

function gitCommit(): string | null {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

export async function runAll(cfg: RunConfig, opts: RunOptions = {}): Promise<Run> {
  const startedAt = new Date().toISOString();
  const suites: SuiteResult[] = [];
  // Suites run one after another, never concurrently, so they do not compete
  // for the client's bandwidth or CPU.
  for (const s of cfg.suites) suites.push(await runSuite(s, cfg, opts));
  const { suites: _s, name, location, baseDir: _b, ...settings } = cfg;
  return {
    schema: RUN_SCHEMA,
    id: randomUUID(),
    name,
    tool: { name: "@sunspell/inspector", version: VERSION, commit: gitCommit() },
    startedAt,
    finishedAt: new Date().toISOString(),
    simulated: suites.some((s) => s.simulated),
    environment: { location, node: process.version, platform: process.platform, arch: process.arch },
    settings,
    suites,
  };
}
