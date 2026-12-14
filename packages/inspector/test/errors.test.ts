import { test } from "node:test";
import assert from "node:assert/strict";
import { httpErrorMessage, readableError } from "../src/errors.ts";

const groq429 =
  '{"error":{"message":"Rate limit reached for model `whisper-large-v3-turbo` in organization `org_01m9pgqs2ye069srrvemz7pt6m` service tier `on_demand` on requests per minute (RPM): Limit 20, Used 20, Requested 1. Please try again in 3s. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing","type":"requests","code":"rate_limit_exceeded"}}';

test("provider errors are readable and carry no account identifiers", () => {
  const m = httpErrorMessage(429, groq429);
  assert.match(m, /^Rate limited by the provider \(HTTP 429\)/);
  assert.match(m, /Limit 20, Used 20/);
  assert.doesNotMatch(m, /org_01m9|console\.groq|Upgrade/);
  assert.equal(readableError(`HTTP 429 ${groq429}`), m, "older run files are shown the same way");
  assert.doesNotMatch(httpErrorMessage(401, '{"error":{"message":"bad key sk-abcdef1234567890 for proj_ABCDEF123"}}'), /sk-abc|proj_ABC/);
  assert.equal(httpErrorMessage(503, ""), "The provider had a server error (HTTP 503)");
});
