# Choose your stack in four questions

Answer four questions, run one file, then improve the slowest stage.

## 1. Live calls or recordings?
- **Live calls** (phone or app conversations): what matters is time to the *first* output of each stage, and the full turn.
- **Recordings** (transcribing calls after they happen): what matters is time to the full transcript for a clip of fixed length.

## 2. Where are your users?
Run the Inspector from a machine near them. Sunspell's own examples run from **US West (California)**; **US East (Virginia)** is the second region. Write the place in the config's `location` so every result says where it came from.

## 3. Which languages?
The built-in test clips are English. For another language, give a clip of your own (`audio`: a 16-bit mono WAV file) or have a text-to-speech stage read your own sentence (`speech`), and set `language`. See [Configuration](configuration.md).

## 4. Free only, or free plus paid keys?
| Your answers | Run this first |
|---|---|
| Live calls, free only | `packages/inspector/examples/free-live-calls.json` (open models on Groq's free tier) |
| Live calls, paid keys welcome | `packages/inspector/examples/sales-calls.json` (two paid stacks, full turn) |
| Recordings, free only | `packages/inspector/examples/recorded-calls.json` with `--only whisper-large-v3-turbo` |
| Recordings, paid keys welcome | `packages/inspector/examples/recorded-calls.json` |
| Models on your own computer or server | `packages/inspector/examples/local-only.json` |

## Then
1. Open the result in the [Inspector](../inspector/index.html) and look at the waterfall of a full turn. The longest bar is your turn budget's biggest cost.
2. Swap the provider or model for that stage only, and run again.
3. Re-run from your users' region before you decide. See [What results mean for you](what-results-mean.md).
