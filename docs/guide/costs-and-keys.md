# Costs and keys

## Who pays
You run the Inspector with your own keys, so each provider bills your own account. Sunspell never pays for your runs and never sees your keys.

Free-tier models cost nothing within the provider's limits. On a paid provider, one suite costs `runs + warmup` requests (a chain two per run, a full turn three, plus one if a clip is synthesised). The CLI prints the total before it starts and refuses any config over 2,000 requests.

## Where keys live
- On your machine, in `.env` (copied from `.env.example`), loaded with `node --env-file=.env`. `.env` is ignored by Git.
- In CI or a cloud runner, in that platform's secret store.
- Behind a gateway that adds the credential itself (for example a cloud environment's network secret): set the variable to the word `proxy`, e.g. `GROQ_API_KEY=proxy`. The Inspector then sends no key and the gateway adds it, so the key never reaches the machine running the test.
- Never in a config file, a chat, a screenshot or a committed file.

Run files and reports never contain keys.

## Keep the bill small
- Use a separate project or key for benchmarking, with a spending limit set in the provider's dashboard.
- Start with `runs: 5` to check a config works, then raise it.
- Free and local models first; paid ones once you know what you want to compare.

## Live examples on sunspell.co
The examples Sunspell runs itself use Sunspell's own keys, fixed tests and a daily limit. Your keys are never sent to a Sunspell server.
