export interface LlmRequest {
  model: string;
  prompt: string;
  system: string;
  maxTokens: number;
  apiKey: string;
  baseUrl?: string;
  options?: Record<string, unknown>;
  signal: AbortSignal;
}

export interface TtsRequest {
  model: string;
  voice: string;
  text: string;
  /** Adapters always request 16-bit little-endian mono PCM at this rate. */
  sampleRate: number;
  apiKey: string;
  baseUrl?: string;
  options?: Record<string, unknown>;
  signal: AbortSignal;
}

export interface LlmAdapter {
  kind: "llm";
  id: string;
  envKey: string | null;
  defaultBaseUrl: string | null;
  simulated?: boolean;
  /** Calls onText for every text delta as it arrives. */
  stream(req: LlmRequest, onText: (delta: string) => void): Promise<void>;
}

export interface TtsAdapter {
  kind: "tts";
  id: string;
  envKey: string | null;
  defaultBaseUrl: string | null;
  simulated?: boolean;
  /** Calls onAudio for every chunk of raw PCM as it arrives. */
  stream(req: TtsRequest, onAudio: (pcm: Uint8Array) => void): Promise<void>;
}

export interface SttRequest {
  model: string;
  /** A complete 16-bit mono PCM WAV file. */
  wav: Uint8Array<ArrayBuffer>;
  language?: string;
  apiKey: string;
  baseUrl?: string;
  options?: Record<string, unknown>;
  signal: AbortSignal;
}

export interface SttAdapter {
  kind: "stt";
  id: string;
  envKey: string | null;
  defaultBaseUrl: string | null;
  simulated?: boolean;
  /** Sends the whole clip and resolves with the final transcript. */
  transcribe(req: SttRequest): Promise<string>;
}

export type Adapter = LlmAdapter | TtsAdapter | SttAdapter;
