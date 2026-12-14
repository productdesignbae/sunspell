# Voice AI in plain words

A voice agent has to do five things, in order, every time a caller stops talking. The caller hears silence for the whole time.

## The five stages of a reply
1. **End of turn**: decide the caller has finished speaking, not just paused. Too eager and the agent interrupts; too cautious and it feels slow.
2. **Speech to text**: turn the caller's words into text (a transcript).
3. **Language model**: read the transcript and start writing a reply.
4. **Text to speech**: turn the reply into a voice and start playing it.
5. **Network**: every stage is a trip to a server somewhere. Distance adds time to each one.

Sunspell measures stages 2, 3 and 4 today, separately and together on one clock (a "full turn"), and records the network handshake time to each provider. End of turn is on the roadmap.

## Ten terms
| Term | What it means | Why it matters |
|---|---|---|
| Latency | Time between asking and getting something back | In a call, latency is silence |
| Time to first token | Time until the language model sends its first piece of text | The reply cannot start before this |
| Time to first audio | Time until the first sound of the reply arrives | This is what the caller waits for |
| Streaming | Sending output piece by piece as it is made | Lets the voice start before the full reply is written |
| Typical (P50, median) | Half of the attempts were faster than this | Your everyday experience |
| Slow moments (P95) | 95 out of 100 attempts were faster than this | The calls people remember and complain about |
| Cold start | Extra delay on the first request to an idle service | Keep connections warm, or callers pay for it |
| Region | Where the measuring machine and the provider's servers are | Numbers from another region may not hold for your users |
| End of turn | The decision that the caller has stopped speaking | Often the largest single delay in a real call |
| Barge-in | The caller interrupts while the agent is speaking | The agent has to stop quickly and listen |

Next: [Choose your stack in four questions](choose-your-stack.md).
