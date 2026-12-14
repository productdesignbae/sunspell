import { readWav } from "../audio.ts";
import { ProviderError } from "../http.ts";
import type { LlmAdapter, SttAdapter, TtsAdapter } from "./types.ts";

// The mock provider exists for demos, CI and UI development.
// It SIMULATES delays with a seeded random generator. Results produced with it
// are flagged `simulated: true` and must never be presented as measurements.

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const rngs = new Map<string, () => number>();
function rng(key: string) {
  let r = rngs.get(key);
  if (!r) rngs.set(key, (r = mulberry32(hash(key))));
  return r;
}

/** Log-normal delay around `median` ms; `spread` is sigma of the log. */
function delay(r: () => number, median: number, spread: number) {
  const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return median * Math.exp(spread * z);
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Error("aborted"));
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new Error("aborted"))), { once: true });
  });
}

const num = (o: Record<string, unknown> | undefined, k: string, d: number) =>
  typeof o?.[k] === "number" ? (o[k] as number) : d;

const REPLY =
  "Sure, I can help with that. Your appointment is confirmed for Thursday at three in the afternoon. Is there anything else you would like me to check?";

export const mockLlm: LlmAdapter = {
  kind: "llm",
  id: "mock",
  envKey: null,
  defaultBaseUrl: null,
  simulated: true,
  async stream(req, onText) {
    const r = rng(`llm:${req.model}`);
    const speed = num(req.options, "speed", 1);
    if (r() < num(req.options, "errorRate", 0)) throw new ProviderError("http", "HTTP 503 simulated overload", 503);
    await sleep(delay(r, num(req.options, "ttftMs", 300), 0.25) / speed, req.signal);
    for (const word of REPLY.split(" ")) {
      onText(word + " ");
      await sleep(delay(r, num(req.options, "tokenMs", 12), 0.3) / speed, req.signal);
    }
  },
};

export const mockTts: TtsAdapter = {
  kind: "tts",
  id: "mock",
  envKey: null,
  defaultBaseUrl: null,
  simulated: true,
  async stream(req, onAudio) {
    const r = rng(`tts:${req.model}`);
    const speed = num(req.options, "speed", 1);
    if (r() < num(req.options, "errorRate", 0)) throw new ProviderError("http", "HTTP 503 simulated overload", 503);
    await sleep(delay(r, num(req.options, "ttfbMs", 150), 0.25) / speed, req.signal);
    const chunkMs = 100;
    const samples = (req.sampleRate * chunkMs) / 1000;
    const silentChunks = Math.round(num(req.options, "leadingSilenceMs", 100) / chunkMs);
    const total = silentChunks + Math.max(3, Math.round(req.text.length / 12));
    for (let c = 0; c < total; c++) {
      const pcm = new Int16Array(samples);
      if (c >= silentChunks) for (let i = 0; i < samples; i++) pcm[i] = Math.round(8000 * Math.sin((i * 2 * Math.PI * 220) / req.sampleRate));
      onAudio(new Uint8Array(pcm.buffer));
      await sleep(delay(r, num(req.options, "chunkMs", 20), 0.2) / speed, req.signal);
    }
  },
};

export const mockStt: SttAdapter = {
  kind: "stt",
  id: "mock",
  envKey: null,
  defaultBaseUrl: null,
  simulated: true,
  async transcribe(req) {
    const r = rng(`stt:${req.model}`);
    const speed = num(req.options, "speed", 1);
    if (r() < num(req.options, "errorRate", 0)) throw new ProviderError("http", "HTTP 503 simulated overload", 503);
    // Simulated: a fixed overhead plus a share of the clip length.
    const clipMs = readWav(req.wav).ms;
    const median = num(req.options, "baseMs", 180) + clipMs * num(req.options, "perAudioMs", 0.05);
    await sleep(delay(r, median, 0.25) / speed, req.signal);
    return "simulated transcript of the test clip";
  },
};
