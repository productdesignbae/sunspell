import { postStream, sseEvents, ProviderError } from "../http.ts";
import type { LlmAdapter } from "./types.ts";

/**
 * Any endpoint that speaks the OpenAI Chat Completions streaming protocol
 * (OpenAI, Groq, Together, Fireworks, local servers, ...). Set `baseUrl`.
 */
function openAiCompatible(id: string, envKey: string | null, defaultBaseUrl: string): LlmAdapter {
  return {
    kind: "llm",
    id,
    envKey,
    defaultBaseUrl,
    async stream(req, onText) {
      const base = (req.baseUrl ?? defaultBaseUrl).replace(/\/$/, "");
      const body = await postStream(`${base}/chat/completions`, {
        headers: req.apiKey ? { authorization: `Bearer ${req.apiKey}` } : {},
        signal: req.signal,
        body: {
          model: req.model,
          stream: true,
          max_completion_tokens: req.maxTokens,
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: req.prompt },
          ],
          ...req.options,
        },
      });
      for await (const ev of sseEvents(body)) {
        if (ev.data === "[DONE]") break;
        let json: any;
        try {
          json = JSON.parse(ev.data);
        } catch {
          throw new ProviderError("protocol", "unparseable stream event");
        }
        if (json.error) throw new ProviderError("protocol", String(json.error.message ?? "stream error"));
        const delta = json.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta.length) onText(delta);
      }
    },
  };
}

export const openai = openAiCompatible("openai", "OPENAI_API_KEY", "https://api.openai.com/v1");
export const groq = openAiCompatible("groq", "GROQ_API_KEY", "https://api.groq.com/openai/v1");
/** Any OpenAI-compatible server, e.g. open models served locally. No key by default; set `apiKeyEnv` if your server needs one. */
export const openaiCompatible = openAiCompatible("openai-compatible", null, "http://localhost:8000/v1");

export const anthropic: LlmAdapter = {
  kind: "llm",
  id: "anthropic",
  envKey: "ANTHROPIC_API_KEY",
  defaultBaseUrl: "https://api.anthropic.com",
  async stream(req, onText) {
    const base = (req.baseUrl ?? this.defaultBaseUrl!).replace(/\/$/, "");
    const body = await postStream(`${base}/v1/messages`, {
      headers: { ...(req.apiKey ? { "x-api-key": req.apiKey } : {}), "anthropic-version": "2023-06-01" },
      signal: req.signal,
      body: {
        model: req.model,
        stream: true,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: "user", content: req.prompt }],
        ...req.options,
      },
    });
    for await (const ev of sseEvents(body)) {
      let json: any;
      try {
        json = JSON.parse(ev.data);
      } catch {
        continue;
      }
      if (json.type === "error") throw new ProviderError("protocol", String(json.error?.message ?? "stream error"));
      if (json.type === "content_block_delta" && json.delta?.type === "text_delta") onText(json.delta.text);
      if (json.type === "message_stop") break;
    }
  },
};
