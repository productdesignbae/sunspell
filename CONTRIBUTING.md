# Contributing to Sunspell

Thank you for helping make voice AI more transparent. This guide is for first-time contributors. If anything here is unclear, open an issue and say so; that is a useful contribution too.

## The three rules
1. **Never fabricate numbers.** A benchmark number comes only from a real run, with its run file. Simulated data uses the built-in `mock` provider, which labels itself as simulated everywhere it appears.
2. **No secrets.** API keys live in your local `.env` or a platform's secret store. Never put a key in code, a config, an issue, a pull request or a screenshot. Run files never contain keys; keep it that way.
3. **No application-company names.** Sunspell names the infrastructure it measures (speech-to-text, language model and text-to-speech providers). It never names companies that build voice applications on top of them, in code, docs, examples or commit messages. Describe use cases generically: "support line", "sales calls", "scheduling".

Also: contribute only your own work, or work under a compatible licence (Apache-2.0, MIT, BSD). Test audio and text must be synthetic or licensed, and say which.

## Set up and run the tests
You need Node.js 22.18 or newer and Git. There is nothing else to install: Node runs the TypeScript sources directly and the tool has no runtime dependencies.

```bash
git clone https://github.com/productdesignbae/sunspell.git
cd sunspell
npm install
npm test
npm run typecheck
```

`npm test` runs every package's tests. They start small local HTTP servers on 127.0.0.1 that pretend to be providers, so no key and no network are needed.

## Where things live
| Path | What |
|---|---|
| `packages/inspector` | The Voice Latency Inspector: measurement engine, provider adapters, CLI, report |
| `docs/guide` | User documentation (Markdown, also published on sunspell.co) |
| `docs/METHODOLOGY.md` | Metric definitions and fairness rules |
| `results/` | Published real run files |

## Add a provider adapter
1. Pick the stage: speech to text (`src/providers/stt.ts`), language model (`llm.ts`) or text to speech (`tts.ts`). If the provider speaks the OpenAI protocol, you may not need code at all: try provider `openai-compatible` with its `baseUrl` first.
2. Write the adapter from the provider's public documentation. Use plain `fetch` through `src/http.ts`; no vendor SDKs, so the measured request path stays visible.
3. Text-to-speech adapters must request raw 16-bit mono PCM, so first audible audio is measured the same way for every provider.
4. Register it in `src/providers/index.ts` with the environment variable that holds its key, and add that variable to `.env.example`.
5. Test it without a key: extend the local fake server in `test/runner.test.ts` (or `test/stt.test.ts`) to check the request shape, the auth header and the timing.
6. In your pull request, say whether you checked it against the live service, and with which model id.

## Change a metric
Metric names and definitions are a public contract. A change needs an update to `docs/METHODOLOGY.md` and a bump of the run schema version in `src/types.ts`, in the same pull request.

## Submit a run to Examples
Add the run file and its config under `results/community/` in a pull request. The rules are on the Docs page "Submit to Examples": it must reproduce, pin exact model ids, state its conditions, be a real run, respect each provider's terms, and contain no keys or personal data.

## Sign your commits (DCO)
Sunspell uses the [Developer Certificate of Origin](https://developercertificate.org/) instead of a contributor licence agreement. Sign off each commit to confirm you wrote it, or have the right to submit it, under the project's licence:

```bash
git commit -s -m "Add an adapter for ..."
```

This adds a `Signed-off-by: Your Name <you@example.com>` line. By contributing you agree your contribution is licensed under Apache-2.0 (code) or CC BY 4.0 (docs and data).

## Pull requests
Small and focused, with tests. CI must pass. A maintainer reviews every pull request. Be kind; see `CODE_OF_CONDUCT.md`.

## Security problems
Do not open a public issue. Write to security@sunspell.co (see `SECURITY.md`).

## Partnerships and press
hello@sunspell.co. Partnerships never buy inclusion, placement or results; see the Methodology page.
