import { test } from "node:test";
import assert from "node:assert/strict";
import { ConfigError, countRequests, validateConfig } from "../src/config.ts";

const llm = { id: "a", kind: "llm", input: "booking-question", provider: "mock", model: "m" };

test("applies defaults and counts requests", () => {
  const c = validateConfig({ suites: [llm, { id: "c", kind: "chain", input: "x y z", llm: { provider: "mock", model: "m" }, tts: { provider: "mock", model: "t" } }] });
  assert.equal(c.runs, 20);
  assert.equal(c.location.label, "undeclared");
  assert.equal(countRequests(c), 22 + 44);
});

test("rejects bad configs with a clear message", () => {
  assert.throws(() => validateConfig({ suites: [] }), ConfigError);
  assert.throws(() => validateConfig({ suites: [{ ...llm, provider: "nope" }] }), /unknown llm provider/);
  assert.throws(() => validateConfig({ suites: [{ ...llm, model: "" }] }), /pin an exact model id/);
  assert.throws(() => validateConfig({ suites: [llm, llm] }), /duplicate id/);
  assert.throws(() => validateConfig({ suites: [{ id: "t", kind: "tts", input: "hi", provider: "cartesia", model: "m" }] }), /"voice" is required/);
});

test("refuses runs above the request safety limit", () => {
  assert.throws(() => validateConfig({ runs: 5000, suites: [llm] }), /safety limit/);
});
