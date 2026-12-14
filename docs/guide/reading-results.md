# Reading results

Reports look the same in the [Inspector](../inspector/index.html) and in the HTML file the CLI writes.

## The header
Where the test ran (declared by whoever ran it), and when, in UTC. A yellow banner means some data is **simulated** by the mock provider: nothing under it is a real measurement.

## Groups
Results are grouped by what was measured: **Full turn (speech → reply audio)**, Response chain, Speech-to-text, Language model, Text-to-speech. Each group opens with a comparison chart: the bar is the median, the black tick is P95.

## Each suite
- **Median and P95**: typical and slow moments. A star on P95 means fewer than 20 samples, so P95 is close to the single slowest one.
- **Success rate and samples**: failed requests are counted, never dropped. Errors are listed by kind: `timeout`, `http`, `network`, `protocol`, `config`.
- **Dot plot**: every measured request, so you can see spread and outliers.
- **Waterfall** (chains and full turns): one real request, the one nearest the median, stage by stage on one clock. Faded bars keep streaming after the reply has started. The dashed line is the first audible sound.
- **Network**: the median time to open a fresh secure connection to each provider host, for context. Nothing is subtracted.
- **All metrics**: P50, P90, P95, P99, min, max, mean and spread for every metric.

## Headline metrics
| Group | Headline |
|---|---|
| Full turn | Caller's speech sent → first audible reply (`turn_audible_ms`) |
| Response chain | Request → first audible audio (`response_audible_ms`) |
| Speech to text | Clip sent → final transcript (`transcript_ms`) |
| Language model | Time to first token (`ttft_ms`) |
| Text to speech | Time to first audible audio (`ttfa_audible_ms`) |

Exact definitions: [Methodology](../methodology/index.html).
