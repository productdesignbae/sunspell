<p align="center">
  <a href="https://github.com/productdesignbae/sunspell" title="Sunspell Voice Latency Inspector on GitHub">
    <picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/hero-light.svg"><img src="assets/readme/hero-light.svg" alt="Sunspell Voice Latency Inspector: real full voice turns measured on one clock, from the end of the caller's speech to the first audible reply. Fastest stack 1330 ms." width="100%"/></picture>
  </a>
</p>

<h1 align="center">Measure voice AI latency <em>on one clock.</em></h1>

<p align="center">
  <strong>Star us&nbsp;❤️&nbsp;→</strong>&nbsp;<a href="https://github.com/productdesignbae/sunspell/stargazers" title="Star the Sunspell Voice Latency Inspector on GitHub"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/btn-star-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/btn-star-light.svg"><img src="assets/readme/btn-star-light.svg" alt="Star Sunspell on GitHub" height="36" align="absmiddle"/></picture></a> &nbsp;·&nbsp;
  <a href="https://sunspell.co" title="sunspell.co: tested results, the Inspector and games"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/btn-site-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/btn-site-light.svg"><img src="assets/readme/btn-site-light.svg" alt="sunspell.co" height="36" align="absmiddle"/></picture></a> &nbsp;·&nbsp;
  <a href="docs/guide/quick-start.md" title="Quick start and guides"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/btn-docs-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/btn-docs-light.svg"><img src="assets/readme/btn-docs-light.svg" alt="Docs" height="36" align="absmiddle"/></picture></a> &nbsp;·&nbsp;
  <a href="https://huggingface.co/spaces/askshiuli/sunspell" title="Sunspell on Hugging Face"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/btn-hf-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/btn-hf-light.svg"><img src="assets/readme/btn-hf-light.svg" alt="Hugging Face" height="36" align="absmiddle"/></picture></a>
</p>

<p align="center">The open-source <b>Voice Latency Inspector</b> times speech to text, the language model, text to speech and the full voice turn <b>on one clock</b>, with your own keys, from your own region. Every number comes with the run file that produced it.</p>

<p align="center">
  <b>One clock</b> · every stage, overlaps included &nbsp;·&nbsp; <b>Your keys</b> · your region, your network &nbsp;·&nbsp; <b>Real runs</b> · never made up
</p>

<div align="center">

[![stars](https://img.shields.io/github/stars/productdesignbae/sunspell?style=flat-square&label=stars&color=FFDA6A)](https://github.com/productdesignbae/sunspell/stargazers)
[![license](https://img.shields.io/badge/license-Apache--2.0-26241F?style=flat-square)](LICENSE)
[![node](https://img.shields.io/badge/node-22.18%2B-26241F?style=flat-square)](https://nodejs.org/)
[![dependencies](https://img.shields.io/badge/runtime%20dependencies-0-9FCBFF?style=flat-square)](packages/inspector/package.json)
[![ci](https://img.shields.io/github/actions/workflow/status/productdesignbae/sunspell/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/productdesignbae/sunspell/actions)

</div>

<br/>

<h2 align="center">One voice turn, <em>one clock</em></h2>

<p align="center">Stages overlap in a real conversation, and audio often starts with silence.<br/>The Inspector times the whole wait the caller hears, not a sum of parts.</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/turn-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/turn-light.svg"><img src="assets/readme/turn-light.svg" alt="One real voice turn: hear 270 ms, think 167 ms, first audible reply at 1330 ms." width="100%"/></picture>
</p>

<br/>

<h2 align="center">How it <em>works</em></h2>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/framework-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/framework-light.svg"><img src="assets/readme/framework-light.svg" alt="How the Voice Latency Inspector works: you bring your keys, a config, audio or text and your region; the engine times hear, think and speak on one clock; you get a run file, an HTML report, a CSV and the Inspector view." width="100%"/></picture>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/kinds-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/kinds-light.svg"><img src="assets/readme/kinds-light.svg" alt="Five kinds of test with their metric names." width="100%"/></picture>
</p>

<br/>

<sub>Sunspell is an independent initiative by Shiuli Chakravorty that makes voice and conversational AI easier to build, understand and evaluate. This repository is its open-source tool. The website, [sunspell.co](https://sunspell.co), is free to use with sign-in; its code is not part of this repository.</sub>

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

<br/>

<h2 align="center">If Sunspell helps you, <em>star it</em> ⭐</h2>

<p align="center">Stars help other voice AI builders find honest numbers. Issues, provider adapters and results from your region are just as welcome: see <a href="CONTRIBUTING.md">CONTRIBUTING.md</a>.</p>

<p align="center">
  <a href="https://github.com/productdesignbae/sunspell/stargazers" title="Star Sunspell on GitHub"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/readme/btn-star-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/readme/btn-star-light.svg"><img src="assets/readme/btn-star-light.svg" alt="Star Sunspell on GitHub" height="44"/></picture></a>
</p>

<p align="center">
  <a href="https://star-history.com/#productdesignbae/sunspell&Date"><img src="https://api.star-history.com/svg?repos=productdesignbae/sunspell&type=Date" alt="Star history of the Sunspell Voice Latency Inspector" width="70%"/></a>
</p>
