# Sunspell Voice Latency Inspector: notes for AI coding assistants

This public repository is Sunspell's open-source tool only. The sunspell.co website is maintained separately and is not open source.

## Rules
- Never fabricate benchmark results. Files in `results/` come only from real runs; simulated data uses the mock provider and is labelled.
- No secrets in Git. Keys go in `.env` (ignored) or a secret store.
- Metric names and definitions are a public contract: change `docs/METHODOLOGY.md` and the run schema version (`packages/inspector/src/types.ts`) together.
- Every error a person can hit says what happened, what is accepted, and what to do next.
- Zero runtime dependencies in `packages/inspector`.

## Commands
- `npm install` · `npm test` · `npm run typecheck` · `npm run demo` (simulated report in `out/`)
- Node 22.18+ runs the `.ts` sources directly. TypeScript with erasable syntax only, `.ts` import extensions.
