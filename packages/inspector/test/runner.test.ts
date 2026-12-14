import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { validateConfig } from "../src/config.ts";
import { renderReport, toCsv } from "../src/report.ts";
import { runAll, runSuite } from "../src/runner.ts";

const fast = { speed: 50 };
const base = { runs: 6, warmup: 1, intervalMs: 0, timeoutMs: 3000 };

test("mock chain run produces ordered, overlapping stage timings", async () => {
  const cfg = validateConfig({
    ...base,
    name: "t",
    suites: [{ id: "c", kind: "chain", input: "booking-question", llm: { provider: "mock", model: "l", options: fast }, tts: { provider: "mock", model: "t", options: fast } }],
  });
  const run = await runAll(cfg, { probeNetwork: false });
  const s = run.suites[0]!;
  assert.equal(run.simulated, true);
  assert.equal(s.attempted, 6);
  assert.equal(s.samples.length, 7);
  assert.equal(s.samples[0]!.warmup, true);
  for (const x of s.samples) {
    const m = x.metrics;
    assert.ok(m["llm_ttft_ms"]! <= m["llm_first_sentence_ms"]!);
    assert.ok(m["llm_first_sentence_ms"]! <= m["response_ms"]!);
    assert.ok(m["response_ms"]! <= m["response_audible_ms"]!);
    // TTS starts before the LLM has finished: the stages overlap.
    assert.ok(m["llm_first_sentence_ms"]! < m["llm_total_ms"]!);
  }
  assert.equal(s.summary["response_ms"]!.n, 6);
  const html = renderReport(run);
  assert.match(html, /Simulated data/);
  assert.match(html, /Waterfall/);
  assert.equal(toCsv(run).split("\n")[0], "run_id,suite,kind,simulated,sample,warmup,started_at,ok,error_kind,metric,value");
});

test("errors are counted, not dropped, and a missing key stops the suite", async () => {
  const cfg = validateConfig({ ...base, runs: 30, suites: [{ id: "e", kind: "llm", input: "hi there", provider: "mock", model: "flaky", options: { ...fast, errorRate: 0.5 } }] });
  const s = (await runAll(cfg, { probeNetwork: false })).suites[0]!;
  assert.equal(s.attempted, 30);
  assert.ok(s.succeeded < 30 && s.succeeded > 0);
  assert.equal(s.errors["http"], 30 - s.succeeded);
  assert.equal(s.successRate, Math.round((s.succeeded / 30) * 100) / 100);

  const keyCfg = validateConfig({ ...base, suites: [{ id: "k", kind: "llm", input: "hi", provider: "openai", model: "any" }] });
  const k = await runSuite(keyCfg.suites[0]!, keyCfg, { env: {}, probeNetwork: false });
  assert.equal(k.samples.length, 1);
  assert.equal(k.samples[0]!.error!.kind, "config");
  assert.match(k.samples[0]!.error!.message, /OPENAI_API_KEY/);
});

// A local server that speaks just enough of each provider protocol to check
// that adapters send the right request and that timings reflect real delays.
function fakeProvider(delayMs: number) {
  const seen: { url: string; headers: http.IncomingHttpHeaders; body: any }[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      seen.push({ url: req.url!, headers: req.headers, body: JSON.parse(raw) });
      if (req.url!.includes("fail")) return void res.writeHead(429).end('{"error":"rate limited"}');
      setTimeout(() => {
        if (req.url!.endsWith("/chat/completions")) {
          res.writeHead(200, { "content-type": "text/event-stream" });
          for (const w of ["Hello ", "there. ", "How can I help?"]) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`);
          res.end("data: [DONE]\n\n");
        } else if (req.url!.endsWith("/v1/messages")) {
          res.writeHead(200, { "content-type": "text/event-stream" });
          res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: "Hello there." } })}\n\n`);
          res.end(`event: message_stop\ndata: {"type":"message_stop"}\n\n`);
        } else {
          res.writeHead(200, { "content-type": "application/octet-stream" });
          res.write(Buffer.alloc(4800)); // 100 ms of silence at 24 kHz
          setTimeout(() => res.end(Buffer.from(new Int16Array(2400).fill(9000).buffer)), delayMs);
        }
      }, delayMs);
    });
  });
  return new Promise<{ url: string; seen: typeof seen; close: () => void }>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen, close: () => server.close() })),
  );
}

test("real adapters against a local fake server: protocol, auth and timing", async () => {
  const delay = 80;
  const f = await fakeProvider(delay);
  const env = { OPENAI_API_KEY: "sk-test", ANTHROPIC_API_KEY: "ak-test", CARTESIA_API_KEY: "ck-test", ELEVENLABS_API_KEY: "ek-test", DEEPGRAM_API_KEY: "dk-test" };
  try {
    const cfg = validateConfig({
      ...base,
      runs: 3,
      warmup: 0,
      suites: [
        { id: "openai", kind: "llm", input: "hi", provider: "openai", model: "m1", baseUrl: f.url },
        { id: "anthropic", kind: "llm", input: "hi", provider: "anthropic", model: "m2", baseUrl: f.url },
        { id: "cartesia", kind: "tts", input: "hi", provider: "cartesia", model: "m3", voice: "v1", baseUrl: f.url },
        { id: "elevenlabs", kind: "tts", input: "hi", provider: "elevenlabs", model: "m4", voice: "v2", baseUrl: f.url },
        { id: "deepgram", kind: "tts", input: "hi", provider: "deepgram", model: "m5", baseUrl: f.url },
        { id: "failing", kind: "llm", input: "hi", provider: "openai", model: "m1", baseUrl: `${f.url}/fail` },
      ],
    });
    const run = await runAll(cfg, { env, probeNetwork: false });
    const by = Object.fromEntries(run.suites.map((s) => [s.id, s]));
    assert.equal(run.simulated, false);
    for (const id of ["openai", "anthropic"]) {
      assert.equal(by[id]!.succeeded, 3, id);
      const p50 = by[id]!.summary["ttft_ms"]!.p50;
      assert.ok(p50 >= delay - 5 && p50 < delay + 150, `${id} ttft ${p50}`);
    }
    for (const id of ["cartesia", "elevenlabs", "deepgram"]) {
      const sum = by[id]!.summary;
      assert.equal(by[id]!.succeeded, 3, id);
      assert.ok(sum["ttfb_ms"]!.p50 >= delay - 5, `${id} ttfb`);
      // Audible audio arrives one more delay after the silent first chunk.
      assert.ok(sum["ttfa_audible_ms"]!.p50 >= sum["ttfb_ms"]!.p50 + delay - 15, `${id} audible`);
      assert.equal(sum["audio_ms"]!.p50, 200); // 100 ms silence + 100 ms tone
    }
    assert.equal(by["failing"]!.succeeded, 0);
    assert.equal(by["failing"]!.errors["http"], 3);
    assert.equal(by["failing"]!.samples[0]!.error!.status, 429);

    const req = (part: string) => f.seen.find((r) => r.url.includes(part))!;
    assert.equal(req("/chat/completions").headers["authorization"], "Bearer sk-test");
    assert.equal(req("/chat/completions").body.stream, true);
    assert.equal(req("/v1/messages").headers["x-api-key"], "ak-test");
    assert.equal(req("/tts/bytes").body.output_format.encoding, "pcm_s16le");
    assert.equal(req("/tts/bytes").body.voice.id, "v1");
    assert.equal(req("/v1/text-to-speech/v2/stream").headers["xi-api-key"], "ek-test");
    assert.match(req("/v1/text-to-speech/v2/stream").url, /output_format=pcm_24000/);
    assert.equal(req("/v1/speak").headers["authorization"], "Token dk-test");
    // No API key may ever appear in a result file.
    assert.doesNotMatch(JSON.stringify(run), /sk-test|ak-test|ck-test|ek-test|dk-test/);
  } finally {
    f.close();
  }
});

test("timeouts are classified as timeouts", async () => {
  const f = await fakeProvider(500);
  try {
    const cfg = validateConfig({ ...base, runs: 1, warmup: 0, timeoutMs: 100, suites: [{ id: "slow", kind: "llm", input: "hi", provider: "openai", model: "m", baseUrl: f.url }] });
    const s = (await runAll(cfg, { env: { OPENAI_API_KEY: "k" }, probeNetwork: false })).suites[0]!;
    assert.equal(s.samples[0]!.error!.kind, "timeout");
  } finally {
    f.close();
  }
});

test('a key set to "proxy" sends no credential, for gateways that add it themselves', async () => {
  const f = await fakeProvider(10);
  try {
    const cfg = validateConfig({
      ...base,
      runs: 1,
      warmup: 0,
      suites: [
        { id: "g", kind: "llm", input: "hi", provider: "groq", model: "m", baseUrl: f.url },
        { id: "o", kind: "llm", input: "hi", provider: "openai", model: "m", baseUrl: f.url },
        { id: "d", kind: "tts", input: "hi", provider: "deepgram", model: "m", baseUrl: f.url },
      ],
    });
    const run = await runAll(cfg, { env: { GROQ_API_KEY: "proxy", OPENAI_API_KEY: "proxy", DEEPGRAM_API_KEY: "proxy" }, probeNetwork: false });
    for (const s of run.suites) assert.equal(s.succeeded, 1, s.id);
    for (const r of f.seen) assert.equal(r.headers["authorization"], undefined);
    assert.doesNotMatch(JSON.stringify(run), /proxy/);
  } finally {
    f.close();
  }
});
