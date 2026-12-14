# Contribute

Sunspell is open source under the Apache License 2.0. Documentation and published data are under CC BY 4.0.

## Set up
```bash
npm install
npm test
npm run typecheck
```
Node.js 22.18+ runs the TypeScript sources directly. There is no build step for the engine and no runtime dependency.

## Add a provider adapter
1. Add it in `packages/inspector/src/providers/` and register it in `index.ts`.
2. Test the request shape and timing against the local fake server in the tests, without a key.
3. Text-to-speech adapters must request raw 16-bit mono PCM.
4. Say in the pull request whether you checked it against the live service.

## Change a metric
Metric names and definitions are a public contract. Change the methodology and the run schema version together.

## Ground rules
- Never fabricate results. Numbers come only from real runs with a committed run file.
- No secrets in the repository.
- No application-company names: describe use cases generically.
- Only your own work, or work under a compatible licence. Test data must be synthetic or licensed, and say which.
- Sign off your commits with `git commit -s` (Developer Certificate of Origin).

Full guide: `CONTRIBUTING.md` in the repository. Security problems: [security@sunspell.co](mailto:security@sunspell.co), never a public issue. Partnerships and press: [hello@sunspell.co](mailto:hello@sunspell.co). Partnerships never buy inclusion, placement or results.
