# Quick start

From nothing to your first result in about ten minutes. Free to try: the first two steps need no key, and the free comparison needs no paid key.

> **Before you start**
> - Node.js 22.18 or newer (`node --version`)
> - A terminal (Terminal on a Mac), and Git
> - Optional: a free Groq key for step 3 (check Groq's current free-tier limits and terms)
>
> Never used a terminal? Ask your AI assistant to set this up for you. Stuck on a step? See [Troubleshooting](troubleshooting.md).

## 1. Install
Download Sunspell and its tools.
```bash
git clone https://github.com/productdesignbae/sunspell.git
cd sunspell
npm install
```
There are no runtime dependencies. (`npx sunspell` will work once the package is published to npm.)

## 2. Try the demo
Simulated data, no key, no cost. It makes a sample report so you know what you will get.
```bash
npm run demo
```
It writes `packages/inspector/out/demo-report.html`. The demo uses a built-in mock provider: **it is simulated data, clearly labelled, not a measurement.**

## 3. Add a free key
Get a free key from Groq's console and put it in a file called `.env`. It stays on your machine.
```bash
cp .env.example .env
```
Then open `.env` and fill in `GROQ_API_KEY=`. Git ignores this file, so it is never committed.

## 4. Run the free comparison
Speech to text and language models, using free models. `check` first: it sends nothing and tells you if anything is missing.
```bash
node --env-file=.env packages/inspector/src/cli.ts check packages/inspector/examples/free-live-calls.json
node --env-file=.env packages/inspector/src/cli.ts run packages/inspector/examples/free-live-calls.json -o run.json --report report.html
```
Before it starts, the CLI prints how many provider requests it will send. Requests are spaced 2.5 seconds apart to stay inside free-tier rate limits, so this takes a few minutes.

## 5. See the result
Drop `run.json` into the [Inspector](../inspector/index.html), or open `report.html`. Both show the same report. Nothing is uploaded.

## What it costs
Free-tier models cost nothing. Paid providers bill your own account for each request; the CLI refuses any config that would send more than 2,000 requests. See [Costs and keys](costs-and-keys.md).

Next: [Run your first comparison](first-comparison.md).
