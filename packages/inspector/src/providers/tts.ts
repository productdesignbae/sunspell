import { postStream, ProviderError } from "../http.ts";
import type { TtsAdapter } from "./types.ts";

// Every adapter requests raw 16-bit little-endian mono PCM so that
// first-audible-audio can be computed identically across providers.
//
// STATUS: these adapters are written from provider documentation and have
// passed protocol tests against a local fake server only. They are marked
// "unverified" in docs/STATUS.md until exercised with real keys.

async function pump(body: ReadableStream<Uint8Array>, onAudio: (b: Uint8Array) => void) {
  for await (const chunk of body) if (chunk.byteLength) onAudio(chunk);
}

export const cartesia: TtsAdapter = {
  kind: "tts",
  id: "cartesia",
  envKey: "CARTESIA_API_KEY",
  defaultBaseUrl: "https://api.cartesia.ai",
  async stream(req, onAudio) {
    const base = (req.baseUrl ?? this.defaultBaseUrl!).replace(/\/$/, "");
    const body = await postStream(`${base}/tts/bytes`, {
      headers: {
        ...(req.apiKey ? { authorization: `Bearer ${req.apiKey}` } : {}),
        "cartesia-version": String(req.options?.["cartesiaVersion"] ?? "2026-03-01"),
      },
      signal: req.signal,
      body: {
        model_id: req.model,
        transcript: req.text,
        voice: { mode: "id", id: req.voice },
        output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: req.sampleRate },
      },
    });
    await pump(body, onAudio);
  },
};

export const elevenlabs: TtsAdapter = {
  kind: "tts",
  id: "elevenlabs",
  envKey: "ELEVENLABS_API_KEY",
  defaultBaseUrl: "https://api.elevenlabs.io",
  async stream(req, onAudio) {
    const base = (req.baseUrl ?? this.defaultBaseUrl!).replace(/\/$/, "");
    const url = `${base}/v1/text-to-speech/${encodeURIComponent(req.voice)}/stream?output_format=pcm_${req.sampleRate}`;
    const body = await postStream(url, {
      headers: req.apiKey ? { "xi-api-key": req.apiKey } : {},
      signal: req.signal,
      body: { text: req.text, model_id: req.model },
    });
    await pump(body, onAudio);
  },
};

export const deepgram: TtsAdapter = {
  kind: "tts",
  id: "deepgram",
  envKey: "DEEPGRAM_API_KEY",
  defaultBaseUrl: "https://api.deepgram.com",
  async stream(req, onAudio) {
    // Deepgram encodes the voice in the model id (e.g. aura-2-thalia-en).
    const base = (req.baseUrl ?? this.defaultBaseUrl!).replace(/\/$/, "");
    const q = new URLSearchParams({
      model: req.model,
      encoding: "linear16",
      sample_rate: String(req.sampleRate),
      container: "none",
    });
    const body = await postStream(`${base}/v1/speak?${q}`, {
      headers: req.apiKey ? { authorization: `Token ${req.apiKey}` } : {},
      signal: req.signal,
      body: { text: req.text },
    });
    await pump(body, onAudio);
  },
};

/**
 * The OpenAI speech protocol (POST /audio/speech with response_format "pcm"):
 * OpenAI itself, and local servers for open models such as Kokoro.
 * This format is fixed at 24 kHz, so the run's sampleRate must be 24000.
 */
function openAiCompatibleTts(id: string, envKey: string | null, defaultBaseUrl: string): TtsAdapter {
  return {
    kind: "tts",
    id,
    envKey,
    defaultBaseUrl,
    async stream(req, onAudio) {
      if (req.sampleRate !== 24000)
        throw new ProviderError("config", `${id} speech returns 24 kHz PCM: set "sampleRate": 24000 in the config`);
      const base = (req.baseUrl ?? defaultBaseUrl).replace(/\/$/, "");
      const body = await postStream(`${base}/audio/speech`, {
        headers: req.apiKey ? { authorization: `Bearer ${req.apiKey}` } : {},
        signal: req.signal,
        body: { model: req.model, input: req.text, voice: req.voice, response_format: "pcm", ...req.options },
      });
      await pump(body, onAudio);
    },
  };
}

export const openaiTts = openAiCompatibleTts("openai", "OPENAI_API_KEY", "https://api.openai.com/v1");
/** For open models you serve yourself. No key by default; set `apiKeyEnv` if your server needs one. */
export const openaiCompatibleTts = openAiCompatibleTts("openai-compatible", null, "http://localhost:8880/v1");
