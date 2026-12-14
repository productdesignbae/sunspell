import { postRaw, readJson, ProviderError } from "../http.ts";
import type { SttAdapter } from "./types.ts";

// Speech-to-text, version 0.2: the whole clip is sent in one request and the
// clock stops when the final transcript has arrived. This is how pipelines
// that wait for the end of the caller's turn use these services. Streaming
// (real-time paced) recognition is a separate, later suite.
//
// STATUS: written from provider documentation and tested against a local fake
// server only, like the other adapters, until exercised with real keys.

/**
 * Any endpoint that speaks the OpenAI audio transcription protocol: OpenAI,
 * Groq (hosts open-source Whisper), and local servers for open models.
 */
function openAiCompatibleStt(id: string, envKey: string | null, defaultBaseUrl: string): SttAdapter {
  return {
    kind: "stt",
    id,
    envKey,
    defaultBaseUrl,
    async transcribe(req) {
      const base = (req.baseUrl ?? defaultBaseUrl).replace(/\/$/, "");
      const form = new FormData();
      form.append("file", new Blob([req.wav], { type: "audio/wav" }), "clip.wav");
      form.append("model", req.model);
      form.append("response_format", "json");
      if (req.language) form.append("language", req.language);
      for (const [k, v] of Object.entries(req.options ?? {})) form.append(k, String(v));
      const res = await postRaw(`${base}/audio/transcriptions`, {
        headers: req.apiKey ? { authorization: `Bearer ${req.apiKey}` } : {},
        body: form,
        signal: req.signal,
      });
      const json = await readJson(res);
      if (typeof json.text !== "string") throw new ProviderError("protocol", "response had no transcript text");
      return json.text;
    },
  };
}

export const openaiStt = openAiCompatibleStt("openai", "OPENAI_API_KEY", "https://api.openai.com/v1");
export const groqStt = openAiCompatibleStt("groq", "GROQ_API_KEY", "https://api.groq.com/openai/v1");
/** For open models you serve yourself. No key by default; set `apiKeyEnv` if your server needs one. */
export const openaiCompatibleStt = openAiCompatibleStt("openai-compatible", null, "http://localhost:8000/v1");

export const deepgramStt: SttAdapter = {
  kind: "stt",
  id: "deepgram",
  envKey: "DEEPGRAM_API_KEY",
  defaultBaseUrl: "https://api.deepgram.com",
  async transcribe(req) {
    const base = (req.baseUrl ?? this.defaultBaseUrl!).replace(/\/$/, "");
    const q = new URLSearchParams({ model: req.model });
    if (req.language) q.set("language", req.language);
    for (const [k, v] of Object.entries(req.options ?? {})) q.set(k, String(v));
    const res = await postRaw(`${base}/v1/listen?${q}`, {
      headers: { ...(req.apiKey ? { authorization: `Token ${req.apiKey}` } : {}), "content-type": "audio/wav" },
      body: req.wav,
      signal: req.signal,
    });
    const json = await readJson(res);
    const text = json?.results?.channels?.[0]?.alternatives?.[0]?.transcript;
    if (typeof text !== "string") throw new ProviderError("protocol", "response had no transcript");
    return text;
  },
};
