# Methodology

Version 0.3 (matches run schema `sunspell.run/0.3`). This document is the contract for what every Sunspell number means.

## Principles
1. **One clock.** Every time is wall-clock milliseconds on the measurement client, using a monotonic clock, from the moment the request is sent.
2. **Measured, not summed.** End-to-end figures are measured directly. Streaming stages overlap, so adding stage medians gives a number no real conversation produces.
3. **What a listener hears.** Speech latency is reported to the first audible sound, not only the first byte.
4. **Failures count.** Errors and timeouts are recorded and reported. They are never silently dropped or retried.
5. **Everything is on the record.** A run file contains the exact models, settings, declared location and every sample.
6. **Simulated is labelled.** The mock provider marks its output `simulated: true`; reports show a banner. Simulated data is never a benchmark.

## Metrics

### Language model (`kind: "llm"`)
| Metric | Clock starts | Clock stops |
|---|---|---|
| `ttft_ms` | Request sent | First non-empty text delta received |
| `first_sentence_ms` | Request sent | The delta that completes the first sentence (at least 8 characters ending in `.`, `!` or `?`) — the earliest moment speech synthesis could start |
| `total_ms` | Request sent | Stream closed |

### Text-to-speech (`kind: "tts"`)
All adapters request raw 16-bit little-endian mono PCM at the configured sample rate (default 24 kHz), so no decoder sits between the network and the measurement.

| Metric | Clock starts | Clock stops |
|---|---|---|
| `ttfb_ms` | Request sent (full text in one request) | First audio bytes received |
| `ttfa_audible_ms` | Request sent | Arrival of the chunk containing the first 10 ms window above −40 dBFS |
| `total_ms` | Request sent | Stream closed |
| `audio_ms` | — | Duration of audio produced |
| `rtf` | — | `total_ms / audio_ms`. Below 1 means faster than real time |

The audible-audio threshold follows the convention used by Artificial Analysis and Coval, so results are comparable in definition (not in vantage point).

### Speech-to-text (`kind: "stt"`)
The whole speech clip is sent in one request, the way a pipeline sends the caller's words once it has decided they finished speaking. Every request in a suite sends the identical clip; its source, length, sample rate and SHA-256 are recorded in the run file.

| Metric | Clock starts | Clock stops |
|---|---|---|
| `transcript_ms` | Request sent (upload begins) | Final transcript received and parsed |
| `audio_ms` | — | Length of the clip |
| `rtf` | — | `transcript_ms / audio_ms` |
| `transcript_words` | — | Words returned; an empty transcript counts as an error |

`transcript_ms` includes uploading the clip, so it depends on the client's upload speed as well as the provider. Clips come from a WAV file (`audio`) or are synthesised once by a text-to-speech stage (`speech`, one extra request). Built-in clips in `packages/inspector/fixtures` are synthetic (eSpeak NG), so this version measures speed, not accuracy on human speech.

Streaming recognition (audio sent in real time, measuring how fast the final transcript arrives after the caller stops) is a separate suite planned next.

### Response chain (`kind: "chain"`)
The LLM stream starts at time zero. When its first sentence completes, a TTS request for that sentence starts while the LLM continues.

| Metric | Meaning |
|---|---|
| `llm_ttft_ms` | Request sent → first LLM text |
| `llm_first_sentence_ms` | Request sent → TTS request started |
| `tts_ttfb_ms` | TTS request started → first audio bytes |
| `response_ms` | Request sent → first audio bytes |
| `response_audible_ms` | Request sent → first audible audio (headline) |

The chain synthesises only the first sentence. That is enough to measure time to first audio; it does not include hearing the caller. The full turn below does.

### Full turn (`kind: "turn"`)
Speech-to-text → LLM → TTS on one clock. The clock starts when the caller's finished utterance is sent for transcription (the whole clip in one request, as in the speech-to-text suite, with the same recorded source, length and SHA-256). The transcript returned by the provider becomes the LLM prompt, so a misheard question changes the reply just as it would in a real call. The reply is then spoken exactly as in the response chain: TTS starts on the first complete sentence while the LLM keeps streaming.

| Metric | Clock starts | Clock stops |
|---|---|---|
| `stt_ms` | Speech sent (upload begins) | Final transcript received and parsed; the LLM request starts here |
| `llm_ttft_ms` | LLM request sent | First LLM text |
| `llm_first_sentence_ms` | LLM request sent | First complete sentence; the TTS request starts here |
| `tts_ttfb_ms` | TTS request sent | First audio bytes |
| `turn_ms` | Speech sent | First audio bytes of the reply |
| `turn_audible_ms` | Speech sent | First audible audio of the reply (headline) |
| `llm_total_ms` | LLM request sent | LLM stream closed |
| `audio_ms` | — | Length of the caller's clip |
| `transcript_words` | — | Words in the transcript; an empty transcript counts as an error |

`turn_ms` and `turn_audible_ms` are measured directly. Stage metrics are shown so you can see where the time went; adding them up does not reproduce the turn figure exactly, because the stages hand over within the same process and the TTS overlaps the LLM.

This is the server side of a turn. It starts after the caller has finished speaking and their audio has reached the pipeline, so it leaves out end-of-turn detection (how long the system waits to decide the caller has stopped), streaming recognition, the caller's network and playback buffering.

## What is not measured yet
A real voice turn also includes the time to decide the caller has finished (end-of-turn detection, often several hundred milliseconds), streaming speech-to-text finalisation, end-of-turn detection, the caller's own network, and device playback buffering (commonly 60–160 ms). **User-perceived latency is higher than any number this version reports.** Streaming speech-to-text and end-of-turn are next on the roadmap; barge-in follows.

## Changelog
- **0.3** (2026-12-13): full voice turn (`kind: "turn"`: speech-to-text → LLM → TTS on one clock) with `stt_ms`, `turn_ms` and `turn_audible_ms`. Earlier metrics are unchanged; 0.1 and 0.2 run files still open in the viewer.
- **0.2** (2026-12-12): speech-to-text suites (`kind: "stt"`); run files record the clip sent; OpenAI-compatible speech protocol for text-to-speech.
- **0.1**: language model, text-to-speech and response chain.

## Sampling
- Requests are sent one at a time, with a pause between them (default 500 ms). Suites run one after another.
- Warm-up requests (default 2) are sent first and excluded from statistics, so results describe warm connections. They remain in the run file, marked `warmup: true`.
- Default 20 measured requests per suite. With fewer than 20 samples, P95 is close to the slowest single sample; reports flag this. For published comparisons use at least 50, across more than one time of day.
- Percentiles use linear interpolation (Hyndman and Fan type 7).
- Timeouts (default 20 s) count as errors of kind `timeout`.

## Network versus processing
The client cannot see inside a provider. To help separate distance from processing, each run times fresh TCP + TLS handshakes to each provider host and reports the median next to the results. It is context, not a correction: nothing is subtracted. The probe is skipped when the client sits behind an HTTPS proxy, because it would not follow the request path.

## Location
The measurement location is **declared by the operator** in the config and printed on every report. Results describe one location at one time. A provider that is fastest from one region may not be from another, which is the main reason to run the tool yourself.

## Fairness rules for published comparisons
1. Pin exact model identifiers. No floating aliases such as "latest".
2. Same input, sample rate, sample count, location and time window for every provider compared.
3. Use each provider's documented low-latency settings and state them. Record any setting that differs between providers.
4. Interleave or repeat runs so that one provider is not measured only at a busy hour.
5. Report median and P95 together, with sample count and success rate.
6. Label independently measured numbers and provider-reported claims separately.
7. Commit the run file. A number without a run file is not published.
8. Offer providers the chance to point out configuration mistakes, and publish corrections.

## Provider terms
Some providers restrict benchmarking or publishing performance comparisons in their terms of service. Before publishing results for a provider, read its current terms and, where required, obtain written permission. See `RESEARCH.md` for the December 2026 review (which itself needs confirming against the live terms).

## Test inputs
Built-in prompts and texts in `packages/inspector/src/inputs.ts` were written for Sunspell. They are synthetic and contain no real conversation data.
