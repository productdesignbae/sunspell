import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { validateConfig } from "../src/config.ts";
import { runAll } from "../src/runner.ts";

test("OpenAI-compatible speech adapter asks for raw PCM and finds the first audible audio", async () => {
  let body: any = null;
  let auth: string | undefined;
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      body = JSON.parse(raw);
      auth = req.headers.authorization;
      res.writeHead(200, { "content-type": "application/octet-stream" });
      res.write(Buffer.alloc(4800)); // 100 ms of silence at 24 kHz
      setTimeout(() => res.end(Buffer.from(new Int16Array(2400).fill(9000).buffer)), 40);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  try {
    const cfg = validateConfig({
      runs: 1, warmup: 0, intervalMs: 0, timeoutMs: 3000,
      suites: [
        { id: "local", kind: "tts", input: "short-reply", provider: "openai-compatible", baseUrl: url, model: "kokoro", voice: "v1" },
        { id: "wrong-rate", kind: "tts", input: "short-reply", provider: "openai-compatible", baseUrl: url, model: "kokoro", voice: "v1" },
      ],
    });
    const [ok] = (await runAll(cfg, { env: {}, probeNetwork: false })).suites;
    assert.equal(ok!.succeeded, 1);
    assert.deepEqual({ model: body.model, voice: body.voice, response_format: body.response_format }, { model: "kokoro", voice: "v1", response_format: "pcm" });
    assert.equal(auth, undefined);
    const m = ok!.samples[0]!.metrics;
    assert.ok(m["ttfa_audible_ms"]! >= m["ttfb_ms"]! + 30);

    const bad = (await runAll({ ...cfg, sampleRate: 16000, suites: [cfg.suites[1]!] }, { env: {}, probeNetwork: false })).suites[0]!;
    assert.equal(bad.samples[0]!.error!.kind, "config");
    assert.match(bad.samples[0]!.error!.message, /24000/);
  } finally {
    server.close();
  }
});
