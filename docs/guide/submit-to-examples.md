# Submit to Examples

Examples are runs anyone can open without installing anything. Runs by Sunspell are labelled **Sunspell**; accepted runs by others are labelled **Community**. Nothing is added automatically.

Results grow by place. Run a test from where you are, and the site files it under your region, with your city, date and time window, so results from different places are never mixed.

## How to submit
1. In your config, set `location.label` to your region and city, for example `"US West (San Francisco Bay Area)"` or `"US East (New York)"`. Labels starting with "US West" or "US East" are grouped under those regions; anything else appears under "Other places".
2. Run it: `node --env-file=.env packages/inspector/src/cli.ts run my-config.json -o run.json`.
3. Open a pull request on GitHub that adds your run file (and the config that produced it) under `results/community/`.

## It is accepted when
1. It reproduces: a reviewer can re-run the config and get results in the same range.
2. Every model is pinned to an exact id.
3. Conditions are stated: location, date, runs, settings.
4. It is a real run (`simulated: false`), with every sample kept.
5. Each provider's terms allow publishing benchmark results.
6. It contains no keys, personal data or real customer audio.

Reviewers may ask providers whether the configuration is right before publishing.
