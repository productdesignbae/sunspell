# sunspell.

**Building in the open. Giving back to the builders.**

Sunspell is an independent initiative that makes voice and conversational AI easier to build, understand and evaluate. Created by Shiuli Chakravorty. This repository is Sunspell's open-source tool, the **Voice Latency Inspector**. The website, [sunspell.co](https://sunspell.co), is free to use; its code is not part of this repository.

> Status: first release, December 2026.

## Voice Latency Inspector

*Measure. Compare. Build better voice AI.*

A provider-independent tool for measuring the latency of voice AI infrastructure **with your own keys, from your own region, on one clock**.

Most published voice latency numbers time a narrow interval (server-side, first byte, one region) and add up stage medians. A real conversation does not work like that: stages overlap, audio often starts with silence, and the network between you and the provider is part of the wait. The Inspector measures what your stack actually does:

- **LLM**: time to first token, and time to the first complete sentence (the earliest moment speech synthesis can start).
- **Text-to-speech**: time to first audio byte, and time to first *audible* audio (leading silence counts as waiting).
- **Response chain (LLM → TTS)**: end-to-end time from request to first audible audio, measured directly, with a waterfall showing how the stages overlap.
- **Full turn (speech → reply audio)**: speech-to-text, language model and text-to-speech on one clock, from the moment the caller's finished utterance is sent to the first audible reply. The provider's transcript becomes the prompt. Example: `packages/inspector/examples/turn.example.json`.
- **Distributions, not averages**: median, P90, P95, P99, every sample plotted, errors and timeouts counted rather than dropped.
- **Reproducible**: each run is a single JSON file recording models, settings, location, sample counts and every sample. Export CSV or a self-contained HTML report.

Streaming speech-to-text, end-of-turn detection and barge-in are planned.

### Try it (no keys, no cost)

Requires Node.js 22.18 or newer. There are no runtime dependencies.

```bash
npm install
```

```bash
npm run demo
```

This writes `out/demo-report.html` using the built-in mock provider. **The demo is simulated data, clearly labelled, and is not a benchmark.**

### Run a real benchmark with your own keys

```bash
cp .env.example .env
```

Add keys for the providers you want to test, copy a config from `packages/inspector/examples/`, pin exact model ids, then:

```bash
node --env-file=.env packages/inspector/src/cli.ts run my-config.json --report out/report.html --csv out/samples.csv
```

You pay only your own provider usage. A config that would send more than 2,000 requests is refused.

Supported today: speech to text with OpenAI, Groq (open-source Whisper) and Deepgram; language models with OpenAI, Groq and Anthropic; text to speech with Cartesia, ElevenLabs, Deepgram and OpenAI's speech protocol; and any OpenAI-compatible endpoint for every stage, including open models on your own machine. Run `node packages/inspector/src/cli.ts providers` for the list.

### Read before publishing results

Some providers' terms restrict benchmarking or publishing comparisons. Check the terms for every provider you test before you publish. See `docs/METHODOLOGY.md`.

## Documentation

| | |
|---|---|
| `docs/guide/` | How to use the Inspector: quick start, configuration, free models, reading results, the run file, troubleshooting (also at [sunspell.co/docs](https://sunspell.co/docs/)) |
| `docs/METHODOLOGY.md` | Metric definitions and fairness rules |
| `results/` | Sunspell's published real runs (CC BY 4.0) and community submissions |
| `packages/inspector/examples/` | Ready-to-run test configs |
| `CONTRIBUTING.md` · `CODE_OF_CONDUCT.md` · `SECURITY.md` | How to take part, and how to report a problem |

## Contact

- General and press: hello@sunspell.co
- Partnerships and sponsored content: partners@sunspell.co
- Security problems (privately, not in an issue): security@sunspell.co
- Privacy: privacy@sunspell.co
- Website: https://sunspell.co · Hugging Face: https://huggingface.co/spaces/askshiuli/sunspell

## License and credit

**Sunspell was created by Shiuli Chakravorty.**

- **Code:** Apache License 2.0 (`LICENSE`).
- **Documentation and published benchmark data:** Creative Commons Attribution 4.0 (CC BY 4.0).
- **Brand (name, sun mark, wordmark, brand images):** all rights reserved. See [`TRADEMARKS.md`](TRADEMARKS.md).

You are welcome to use, copy, change and redistribute Sunspell, including commercially. In plain words, if you copy or redistribute the code you must:

1. keep the copyright line and the licence (`LICENSE`);
2. keep the `NOTICE` file, or its text, with your copy;
3. mark the files you changed, so nobody mistakes your changes for the original.

If you reuse the docs or published results, credit "Sunspell, created by Shiuli Chakravorty" with a link to sunspell.co.

The code is open; the brand is reserved. The name **Sunspell**, the wordmark, the pixel sun mark and the brand images are not licensed for other products or services (Apache-2.0, section 6). You may say your work is "based on Sunspell" or "measured with Sunspell". Details: [`TRADEMARKS.md`](TRADEMARKS.md).

## How to cite

> Chakravorty, S. (2026). *Sunspell Voice Latency Inspector* (version 0.1.0). https://sunspell.co · https://github.com/productdesignbae/sunspell

Machine-readable citation: `CITATION.cff` (GitHub shows a "Cite this repository" button for it).

When you publish numbers measured with Sunspell, link to the run file and add the badge:

```markdown
[![Measured with Sunspell](https://sunspell.co/badge.svg)](https://sunspell.co)
```

The badge is a static image. Sunspell adds no tracking or telemetry to the tool or the badge. 

Sunspell is independent of any provider it measures and of any company its founder works with.
