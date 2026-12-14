# Troubleshooting and FAQ

**"missing API key: set the … environment variable"**: the key is not in `.env`, or you forgot `--env-file=.env`.

**"unknown … provider"**: check the spelling against `node packages/inspector/src/cli.ts providers`.

**"model" is required / model not found**: pin an exact model id from the provider's current docs. Ids change; update the config.

**HTTP 429**: rate limit. Raise `intervalMs` (free tiers often need 2,000 ms or more) or lower `runs`.

**Timeouts**: the provider was slower than `timeoutMs` (20 s by default), or a firewall or proxy blocked the request. Timeouts are counted as errors on purpose.

**"empty transcript"**: speech to text returned no words. Check the clip is 16-bit mono WAV and the `language` hint is right.

**Network probe says skipped**: you are behind an HTTPS proxy, so a direct handshake time would not describe your real path. Results are still valid.

**Node says it cannot run `.ts` files**: you need Node.js 22.18 or newer.

## Why do my numbers differ from someone else's?
Region, time of day, network, model version, settings and input length all change latency. That is why every result carries where, when and how it was measured, and why you should measure from your own users' region.

## Why not just add up the stage times?
Stages overlap: the voice starts while the language model is still writing. Sunspell measures the whole turn on one clock instead.
