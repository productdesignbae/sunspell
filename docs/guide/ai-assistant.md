# Use Sunspell with your AI assistant

Every Docs page is plain Markdown, so a coding assistant can read it directly. The list of pages for assistants is at [llms.txt](../llms.txt).

## Copy this prompt
Replace the parts in brackets.

```text
I'm building a voice agent for [use case, e.g. booking calls for a clinic].
My users are mostly in [region]. I want to compare voice AI providers for
speed using Sunspell's Voice Latency Inspector
(https://github.com/productdesignbae/sunspell). Read the docs listed at
https://sunspell.co/llms.txt first.

Please:
1. Check I have Node.js 22.18 or newer and install the Inspector.
2. Run the demo (no key, no cost) and show me the report.
3. Write a config for my use case, starting with free models.
4. Before every real run, show me the exact command and the number of
   provider requests it will send, and wait for my OK.
5. Run it, open the report, and explain which stage is slowest.
6. Help me wire the fastest combination into my app.

Rules: never ask me to paste an API key into this chat. Keys go in a local
.env file that is never committed. Commit run.json files, never .env.
```

## What your assistant can do
- Install the Inspector and run the demo.
- Write and check a config file for your stack.
- Run comparisons with keys you put in `.env` yourself.
- Read the result file and explain where the time goes.
- Wire the chosen providers into your app.

## Safety rules
- **Never paste a key into a chat.** Put it in `.env` on your machine yourself.
- **Ask before each run.** The CLI prints how many provider requests a config will send before it starts; paid providers bill you for each one.
- **Commit `run.json`, never `.env`.** Run files never contain keys.
