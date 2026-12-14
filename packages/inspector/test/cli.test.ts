import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { preflight, hintFor } from "../src/preflight.ts";
import { validateConfig } from "../src/config.ts";

const CLI = resolve(import.meta.dirname, "../src/cli.ts");
const cli = (args: string[], cwd: string, env: Record<string, string> = {}) =>
  spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: { PATH: process.env.PATH ?? "", ...env } });

test("preflight: placeholders, missing keys and missing clips are reported before anything is sent", () => {
  const cfg = {
    ...validateConfig({
      suites: [
        { id: "a", kind: "llm", input: "x", provider: "groq", model: "PIN-EXACT-MODEL-ID" },
        { id: "b", kind: "stt", input: "x", provider: "openai-compatible", model: "YOUR-LOCAL-STT-MODEL", audio: "missing.wav" },
        { id: "c", kind: "llm", input: "x", provider: "openai-compatible", model: "local-model" },
      ],
    }),
    baseDir: tmpdir(),
  };
  const p = preflight(cfg, {});
  assert.ok(p.some((x) => /a: "model" is still the placeholder/.test(x)));
  assert.ok(p.some((x) => /b: .*local server serves/.test(x)));
  assert.ok(p.some((x) => /audio file "missing.wav" does not exist/.test(x)));
  assert.ok(p.some((x) => /^GROQ_API_KEY is not set \(needed by a\)/.test(x)));
  // A local OpenAI-compatible server needs no key.
  assert.ok(!p.some((x) => /needed by [^)]*\bc\b/.test(x)));
  assert.match(hintFor({ kind: "http", status: 429, message: "" }), /intervalMs/);
  assert.match(hintFor({ kind: "network", message: "" }), /local server is running/);
});

test("init writes a use-case config whose clip paths still work; check and run explain what is missing", () => {
  const dir = mkdtempSync(join(tmpdir(), "sunspell-init-"));
  const list = cli(["init"], dir);
  for (const t of ["support-line", "sales-calls", "recorded-calls", "scheduling-free", "local-only"]) assert.match(list.stdout, new RegExp(t));
  const made = cli(["init", "recorded-calls", "-o", "rec.json"], dir);
  assert.equal(made.status, 0, made.stderr);
  const cfg = JSON.parse(readFileSync(join(dir, "rec.json"), "utf8"));
  assert.ok(readFileSync(resolve(dir, cfg.suites[0].audio)).byteLength > 1000, "clip path resolves from the new location");
  assert.equal(cli(["init", "recorded-calls", "-o", "rec.json"], dir).status, 1, "never overwrites without -y");

  const check = cli(["check", "rec.json"], dir);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /GROQ_API_KEY is not set/);
  const run = cli(["run", "rec.json"], dir);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /nothing was sent[\s\S]*--only/);
  assert.match(cli(["check", "rec.json", "--only", "whisper-large-v3-turbo"], dir, { GROQ_API_KEY: "k" }).stdout, /Ready to run/);
  assert.match(cli(["run", "nope.json"], dir).stderr, /cannot find "nope.json"/);
  writeFileSync(join(dir, "broken.json"), "{");
  assert.match(cli(["check", "broken.json"], dir).stderr, /not valid JSON/);
});

test("every shipped example config is valid", () => {
  const dir = resolve(import.meta.dirname, "../examples");
  const out = execFileSync(process.execPath, [CLI, "init"], { encoding: "utf8" });
  assert.ok(out.split("\n").filter((l) => l.startsWith("  ")).length >= 10);
  for (const f of ["support-line", "sales-calls", "recorded-calls", "scheduling-free", "local-only"])
    validateConfig(JSON.parse(readFileSync(join(dir, `${f}.json`), "utf8")));
});
