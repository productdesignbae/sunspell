// The simulated demo run: mock provider only, labelled simulated everywhere it appears.

export const DEMO_CONFIG = {
  name: "Demo run (simulated)",
  location: { label: "local demo — simulated" },
  runs: 30,
  warmup: 1,
  intervalMs: 0,
  suites: [
    { id: "Simulated full turn A", kind: "turn", input: "booking-question", stt: { provider: "mock", model: "mock-stt-a", options: { speed: 4 } }, llm: { provider: "mock", model: "mock-llm-a", options: { speed: 4 } }, tts: { provider: "mock", model: "mock-tts-a", options: { speed: 4 } } },
    { id: "Simulated full turn B", kind: "turn", input: "booking-question", stt: { provider: "mock", model: "mock-stt-b", options: { speed: 4, baseMs: 320 } }, llm: { provider: "mock", model: "mock-llm-b", options: { speed: 4, ttftMs: 520 } }, tts: { provider: "mock", model: "mock-tts-b", options: { speed: 4, ttfbMs: 90, leadingSilenceMs: 300 } } },
    { id: "Simulated full turn C", kind: "turn", input: "booking-question", stt: { provider: "mock", model: "mock-stt-c", options: { speed: 4, baseMs: 420 } }, llm: { provider: "mock", model: "mock-llm-c", options: { speed: 4, ttftMs: 640 } }, tts: { provider: "mock", model: "mock-tts-c", options: { speed: 4, ttfbMs: 220, leadingSilenceMs: 200 } } },
    { id: "Simulated response chain A", kind: "chain", input: "booking-question", llm: { provider: "mock", model: "mock-llm-a", options: { speed: 4 } }, tts: { provider: "mock", model: "mock-tts-a", options: { speed: 4 } } },
    { id: "Simulated response chain B", kind: "chain", input: "booking-question", llm: { provider: "mock", model: "mock-llm-b", options: { speed: 4, ttftMs: 520 } }, tts: { provider: "mock", model: "mock-tts-b", options: { speed: 4, ttfbMs: 90, leadingSilenceMs: 300 } } },
    { id: "Simulated text-to-speech A", kind: "tts", input: "short-reply", provider: "mock", model: "mock-tts-a", options: { speed: 4 } },
    { id: "Simulated text-to-speech B", kind: "tts", input: "short-reply", provider: "mock", model: "mock-tts-b", options: { speed: 4, ttfbMs: 90, leadingSilenceMs: 300, errorRate: 0.08 } },
    { id: "Simulated speech-to-text A", kind: "stt", input: "booking-question", provider: "mock", model: "mock-stt-a", options: { speed: 4 } },
    { id: "Simulated speech-to-text B", kind: "stt", input: "booking-question", provider: "mock", model: "mock-stt-b", options: { speed: 4, baseMs: 320 } },
    { id: "Simulated language model A", kind: "llm", input: "booking-question", provider: "mock", model: "mock-llm-a", options: { speed: 4 } },
    { id: "Simulated language model B", kind: "llm", input: "booking-question", provider: "mock", model: "mock-llm-b", options: { speed: 4, ttftMs: 520 } },
    { id: "Simulated text-to-speech C", kind: "tts", input: "short-reply", provider: "mock", model: "mock-tts-c", options: { speed: 4, ttfbMs: 230, leadingSilenceMs: 150 } },
    { id: "Simulated speech-to-text C", kind: "stt", input: "booking-question", provider: "mock", model: "mock-stt-c", options: { speed: 4, baseMs: 450 } },
    { id: "Simulated language model C", kind: "llm", input: "booking-question", provider: "mock", model: "mock-llm-c", options: { speed: 4, ttftMs: 700 } },
  ],
};
