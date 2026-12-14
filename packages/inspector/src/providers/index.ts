import { anthropic, groq, openai, openaiCompatible } from "./llm.ts";
import { cartesia, deepgram, elevenlabs, openaiCompatibleTts, openaiTts } from "./tts.ts";
import { mockLlm, mockStt, mockTts } from "./mock.ts";
import { deepgramStt, groqStt, openaiCompatibleStt, openaiStt } from "./stt.ts";
import type { LlmAdapter, SttAdapter, TtsAdapter } from "./types.ts";

export const llmAdapters: Record<string, LlmAdapter> = {
  openai,
  groq,
  anthropic,
  "openai-compatible": openaiCompatible,
  mock: mockLlm,
};

export const ttsAdapters: Record<string, TtsAdapter> = {
  cartesia,
  elevenlabs,
  deepgram,
  openai: openaiTts,
  "openai-compatible": openaiCompatibleTts,
  mock: mockTts,
};

export const sttAdapters: Record<string, SttAdapter> = {
  openai: openaiStt,
  groq: groqStt,
  deepgram: deepgramStt,
  "openai-compatible": openaiCompatibleStt,
  mock: mockStt,
};

export type { LlmAdapter, SttAdapter, TtsAdapter } from "./types.ts";
