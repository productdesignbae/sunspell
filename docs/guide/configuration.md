# Configuration

A config is one JSON file. Paths inside it are relative to the file.

## Run settings
| Field | Default | Meaning |
|---|---|---|
| `name` | "Untitled run" | Shown on the report |
| `location` | `{ "label": "undeclared" }` | Where you run from: `label`, optional `cloud` and `region`. Declared by you, not detected |
| `runs` | 20 | Measured requests per suite. Use 50 or more before publishing |
| `warmup` | 2 | Requests sent first and left out of the statistics |
| `intervalMs` | 500 | Pause between requests |
| `timeoutMs` | 20000 | A request slower than this counts as a timeout |
| `maxTokens` | 120 | Language model reply limit |
| `sampleRate` | 24000 | Text-to-speech audio sample rate (Hz) |
| `suites` | required | The tests to run, one after another |

A config that would send more than 2,000 provider requests is refused.

## Suites
Every suite has an `id` (unique), a `kind` and an `input`.

| Kind | Measures | Stage fields |
|---|---|---|
| `llm` | Language model | `provider`, `model` |
| `tts` | Text to speech | `provider`, `model`, `voice` |
| `stt` | Speech to text | `provider`, `model`, plus a clip: `audio` or `speech` |
| `chain` | Language model → text to speech | `llm`, `tts` |
| `turn` | Speech to text → language model → text to speech | `stt`, `llm`, `tts`, plus a clip: `audio` or `speech` |

A stage is an object with `provider`, `model` and, as needed, `voice`, `baseUrl`, `apiKeyEnv` and `options`. For `llm`, `tts` and `stt` suites the stage fields sit directly on the suite.

- `model`: an exact model id. Required.
- `voice`: required for text to speech, except Deepgram (the voice is part of the model id).
- `baseUrl`: override the provider address, for a proxy or a local server.
- `apiKeyEnv`: the environment variable holding the key, if not the default.
- `options`: extra request fields sent to the provider as they are, and recorded in the result.

## Inputs
`input` is a built-in id or your own text.

| Id | Used for | Text |
|---|---|---|
| `booking-question` | Prompts, clips | A caller asking to move a dentist appointment |
| `order-status` | Prompts, clips | A caller asking where their order is |
| `short-reply` | Speech | A one-sentence agent reply |
| `medium-reply` | Speech | A two-sentence agent reply |

## Speech clips (`stt` and `turn`)
- `audio`: path to a 16-bit mono PCM WAV file. Built-in clips: `packages/inspector/fixtures/booking-question.wav` and `order-status.wav` (synthetic voices).
- `speech`: a text-to-speech stage that reads `input` aloud once before the runs start. That is one extra request.
- `language`: optional hint such as `en`.

Every request in a suite sends the identical clip; its length and SHA-256 are recorded in the result.

## Example
```json
{
  "name": "Full voice turn",
  "location": { "label": "US West (California)" },
  "runs": 30,
  "suites": [{
    "id": "my-turn", "kind": "turn", "input": "booking-question",
    "audio": "../fixtures/booking-question.wav",
    "stt": { "provider": "groq", "model": "whisper-large-v3-turbo" },
    "llm": { "provider": "groq", "model": "openai/gpt-oss-20b" },
    "tts": { "provider": "deepgram", "model": "EXACT-VOICE-MODEL-ID" }
  }]
}
```
