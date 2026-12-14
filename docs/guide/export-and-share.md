# Export and share

| Format | Command | Use it for |
|---|---|---|
| Run file (JSON) | `run … -o run.json` | The record. Commit it, share it, re-draw it |
| HTML report | `run … --report report.html` or `report run.json -o report.html` | One self-contained file: no scripts, fonts or network calls |
| CSV | `run … --csv samples.csv` or `export run.json -o samples.csv` | One row per sample and metric, for spreadsheets |

Commands start with `node packages/inspector/src/cli.ts`.

To show someone a result, send the run file and point them to the [Inspector](../inspector/index.html): it opens there in their browser, with nothing uploaded.

When you publish numbers, publish the run file with them, say where and when they were measured, and check each provider's terms first: some restrict publishing benchmarks.
