# Run your first comparison

## 1. Pick an example
Start from a ready-made config for your use case:

```bash
node packages/inspector/src/cli.ts init
node packages/inspector/src/cli.ts init support-line -o my-config.json
```

| Use case | Template |
|---|---|
| Support line, free first | `support-line` |
| Sales calls, comparing two paid stacks | `sales-calls` |
| Recorded calls (batch transcripts) | `recorded-calls` |
| Scheduling bot, cheapest free stack | `scheduling-free` |
| Local models only, nothing leaves your machine | `local-only` |

Or copy any file from `packages/inspector/examples/`:

| File | What it compares |
|---|---|
| `free-live-calls.json` | Free speech-to-text and language models on Groq |
| `turn.example.json` | A full voice turn: speech to text, language model, text to speech |
| `chain.example.json` | Language model to text to speech (the reply only) |
| `tts-comparison.example.json` | Text-to-speech providers on the same sentence |
| `free-local-models.json` | Open models running on your own machine |

## 2. Edit the providers
Each suite names a `provider` and an exact `model`. Replace every `PIN-EXACT-MODEL-ID` with a real, dated model id from the provider's docs. Never use floating names such as "latest": they change under you and make results impossible to reproduce.

Set `location.label` to where you are running from, for example `US West (California)`.

## 3. Check, then run
`check` sends nothing. It counts the requests and lists anything missing: keys, placeholder model ids, clip files.

```bash
node --env-file=.env packages/inspector/src/cli.ts check my-config.json
```

If only some suites are ready (say you have a free key but not a paid one), run just those with `--only suite-a,suite-b`.

```bash
node --env-file=.env packages/inspector/src/cli.ts run my-config.json -o run.json --report report.html --csv samples.csv
```
Suites run one after another, one request at a time, so they do not compete for your connection.

## 4. Read the result
Open `report.html` or drop `run.json` into the [Inspector](../inspector/index.html). Start with the comparison chart at the top of each group, then the waterfall. [Reading results](reading-results.md) explains every part.

## Make it fair
Same input, same sample rate, same number of runs, same place, same hour for every provider you compare. Use each provider's documented low-latency settings and write them in `options`. The full rules are in the [Methodology](../methodology/index.html).
