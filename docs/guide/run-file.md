# Run file format

Every run writes one JSON file. It holds the full config, where and when it ran, and every sample, so anyone can check or re-draw the results. It never contains API keys.

Current schema: `sunspell.run/0.3`. Older files (`0.1`, `0.2`) still open in the Inspector.

## Top level
| Field | Meaning |
|---|---|
| `schema` | Format version |
| `id` | Random id of this run |
| `name` | From the config |
| `tool` | Name, version and Git commit of the Inspector |
| `startedAt`, `finishedAt` | UTC timestamps |
| `simulated` | `true` if any suite used the mock provider |
| `environment` | Declared `location`, plus Node version, platform and processor type |
| `settings` | `runs`, `warmup`, `intervalMs`, `timeoutMs`, `maxTokens`, `sampleRate` |
| `suites` | One result per suite |

## Each suite
| Field | Meaning |
|---|---|
| `id`, `kind`, `config` | The suite as configured |
| `input` | Input id and length; for speech, the clip's source, length, sample rate and SHA-256 |
| `simulated` | Mock provider or simulated clip used |
| `network` | Fresh connection time to each provider host |
| `samples` | Every request, warm-ups included and marked |
| `attempted`, `succeeded`, `successRate`, `errors` | Counts; warm-ups excluded |
| `summary` | Statistics per metric: `n`, `min`, `p50`, `p90`, `p95`, `p99`, `max`, `mean`, `stdev` |

## Each sample
`index`, `warmup`, `startedAt`, `ok`, `error` (`kind`, `message`, `status`), `metrics` (milliseconds unless the name says otherwise) and `spans` (stage start and end times, for the waterfall).
