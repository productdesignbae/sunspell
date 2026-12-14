# Add your own provider

## Supported today
| Stage | Provider id | Key variable |
|---|---|---|
| Speech to text | `openai`, `groq`, `deepgram` | `OPENAI_API_KEY`, `GROQ_API_KEY`, `DEEPGRAM_API_KEY` |
| Language model | `openai`, `groq`, `anthropic` | `OPENAI_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` |
| Text to speech | `cartesia`, `elevenlabs`, `deepgram`, `openai` | `CARTESIA_API_KEY`, `ELEVENLABS_API_KEY`, `DEEPGRAM_API_KEY`, `OPENAI_API_KEY` |
| Any stage | `openai-compatible` | none by default |
| Any stage | `mock` | none (simulated, for demos and tests) |

Run `node packages/inspector/src/cli.ts providers` for the current list.

Adapters are written from each provider's public documentation and tested against a local fake server. The pull request for each adapter says whether it was checked against the live service.

## Any OpenAI-compatible endpoint
Many hosts and local servers speak the same protocol as OpenAI. Use provider `openai-compatible` and give its address:

```json
{ "id": "my-host", "kind": "llm", "input": "booking-question",
  "provider": "openai-compatible", "baseUrl": "https://api.example.com/v1",
  "model": "exact-model-id", "apiKeyEnv": "MY_HOST_API_KEY" }
```

`apiKeyEnv` names the environment variable that holds the key. Leave it out for a local server that needs none.

## A provider with its own protocol
Write an adapter: see [Contribute](contribute.md). Text-to-speech adapters must request raw 16-bit mono PCM so first audible audio is measured the same way for every provider.
