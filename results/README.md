# Published results

Real run files shown on the site's Examples page.

- `sunspell/`: runs by Sunspell. Each needs the founder's approval and a check of every provider's terms before the site goes public.
  - **2026-12-13** (`2026-12-13-*.json`): the first real runs, five examples, every relevant model on Groq and OpenAI, measured from a Claude Code cloud session whose region is not verified (labelled "Sunspell cloud test machine (region not verified)"). Suites for one provider whose terms require written permission to publish benchmark results were removed before publishing; each affected run file says so in its `note`.
- `community/`: runs submitted by pull request and accepted under the rules in `docs/guide/submit-to-examples.md`.

Put the config that produced each run next to it, named `<run>.config.json`. The site build refuses any run file marked `simulated` (the mock provider): only real measurements are published. A run's region comes from its declared `location` (`region` `us-west2` or `us-east4`, or a label starting with "US West" or "US East", e.g. "US East (New York)"; anything else is listed under "Other places").
