# Free models, no cost

"Free" means three different things. Sunspell always says which.

| Tier | What it means | What a number means |
|---|---|---|
| **Free, hosted** | Open models on a provider's free tier, called over the internet | That provider's servers, from the stated region |
| **Free, on your machine** | Open weights you run yourself | Your hardware. Sunspell publishes no rank for these, because speed depends on the machine |
| **Coming later** | Models the Inspector cannot measure yet | Listed so you know they are planned |

## Free, hosted (Groq free tier)
| Stage | Model | Licence |
|---|---|---|
| Speech to text | Whisper large-v3-turbo | MIT |
| Speech to text | Whisper large-v3 | MIT |
| Language model | gpt-oss-20b | Apache-2.0 |
| Language model | gpt-oss-120b | Apache-2.0 |
| Language model | Qwen3.8 27B | See its model card |
| Language model | ALLaM 2 7B | See its model card |

Config: `packages/inspector/examples/free-live-calls.json`. Get a key at console.groq.com. Groq's free plan allows about 20 requests a minute per speech model, so the example waits 3.5 s between requests. Model ids change: if a run fails with "model not found", check Groq's current model list and update the `model` field.

## Free, on your machine
| Stage | Model | Licence |
|---|---|---|
| Speech to text | Whisper (whisper.cpp), Parakeet TDT, Moonshine | MIT, CC-BY-4.0, MIT |
| Text to speech | Kokoro-82M, Orpheus | Apache-2.0 |

Serve the model behind an OpenAI-compatible endpoint (most local servers offer one) and use provider `openai-compatible` with your server's `baseUrl`. No key is needed. Template: `init local-only`.

To try the local path in a minute, without downloading a model, Sunspell includes a small speech server that wraps eSpeak NG, an open-source synthesiser (install `espeak-ng` and `ffmpeg` first). Its voice is robotic; it proves the path, it is not a voice to ship.

```bash
node packages/inspector/tools/espeak-tts-server.ts
node packages/inspector/src/cli.ts init local-only -o local.json
node packages/inspector/src/cli.ts run local.json --only local-voice -o local-run.json
```

## Coming later
Speech-to-speech models (Moshi), end-of-turn models (Silero VAD, Smart Turn) and "who spoke when" (pyannote).

Check each model's licence yourself before shipping it in a product. Licences above were noted in December 2026.
