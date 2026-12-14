import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { pcmToWav, readWav } from "../src/audio.ts";
import { ConfigError, countRequests, validateConfig } from "../src/config.ts";
import { renderReport } from "../src/report.ts";
import { runAll, runSuite } from "../src/runner.ts";

const fast = { speed: 50 };
const base = { runs: 5, warmup: 1, intervalMs: 0, timeoutMs: 3000 };

function tone(ms: number, rate = 16000) {
  const pcm = new Int16Array((rate * ms) / 1000);
  for (let i = 0; i < pcm.length; i++) pcm[i] = Math.round(5000 * Math.sin((i * 2 * Math.PI * 200) / rate));
  return pcmToWav(new Uint8Array(pcm.buffer), rate);
}

test("WAV round trip, and anything but 16-bit mono PCM is rejected", () => {
  const wav = tone(500);
  const info = readWav(wav);
  assert.equal(info.sampleRate, 16000);
  assert.equal(Math.round(info.ms), 500);
  const stereo = new Uint8Array(wav);
  new DataView(stereo.buffer).setUint16(22, 2, true);
  assert.throws(() => readWav(stereo), /16-bit mono/);
  assert.throws(() => readWav(new Uint8Array(20)), /not a WAV/);
});

test("speech-to-text config: needs a clip, one source only, and synthesis counts as a request", () => {
  assert.throws(
    () => validateConfig({ ...base, suites: [{ id: "s", kind: "stt", input: "booking-question", provider: "groq", model: "m" }] }),
    (e: unknown) => e instanceof ConfigError && /needs a clip/.test(e.message),
  );
  assert.throws(
    () => validateConfig({ ...base, suites: [{ id: "s", kind: "stt", input: "x", provider: "groq", model: "m", audio: "a.wav", speech: { provider: "mock", model: "t" } }] }),
    /not both/,
  );
  const cfg = validateConfig({ ...base, suites: [{ id: "s", kind: "stt", input: "booking-question", provider: "mock", model: "m", speech: { provider: "mock", model: "t" } }] });
  assert.equal(countRequests(cfg), 5 + 1 + 1);
});

test("mock speech-to-text run is labelled simulated and records the clip", async () => {
  const cfg = validateConfig({ ...base, name: "t", suites: [{ id: "s", kind: "stt", input: "booking-question", provider: "mock", model: "m", options: fast }] });
  const run = await runAll(cfg, { probeNetwork: false });
  const s = run.suites[0]!;
  assert.equal(run.schema, "sunspell.run/0.3");
  assert.equal(run.simulated, true);
  assert.equal(s.succeeded, 5);
  assert.equal(s.input.audio!.source, "simulated");
  assert.match(s.input.audio!.sha256, /^[0-9a-f]{64}$/);
  for (const x of s.samples) {
    assert.ok(x.metrics["transcript_ms"]! > 0);
    assert.equal(x.metrics["audio_ms"], s.input.audio!.ms);
    assert.ok(x.metrics["transcript_words"]! > 0);
  }
  assert.equal("baseDir" in run.settings, false);
  assert.match(renderReport(run), /Speech-to-text/);
});

test("a clip synthesised by a text-to-speech stage is used for every request", async () => {
  const cfg = validateConfig({
    ...base,
    suites: [{ id: "s", kind: "stt", input: "short-reply", provider: "mock", model: "m", options: fast, speech: { provider: "mock", model: "t", options: fast } }],
  });
  const s = (await runAll(cfg, { probeNetwork: false })).suites[0]!;
  assert.equal(s.input.audio!.sampleRate, 24000);
  assert.equal(s.succeeded, 5);
});

test("a missing audio file fails the suite once, as a config error", async () => {
  const cfg = validateConfig({ ...base, suites: [{ id: "s", kind: "stt", input: "x", provider: "mock", model: "m", audio: "does-not-exist.wav" }] });
  const s = await runSuite(cfg.suites[0]!, { ...cfg, baseDir: tmpdir() }, { probeNetwork: false });
  assert.equal(s.samples.length, 1);
  assert.equal(s.samples[0]!.error!.kind, "config");
  assert.match(s.samples[0]!.error!.message, /cannot read audio file/);
});

test("OpenAI-compatible and Deepgram adapters send the clip and time the full response", async () => {
  const delayMs = 60;
  const seen: { url: string; headers: http.IncomingHttpHeaders; raw: Buffer }[] = [];
  const server = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(parts);
      seen.push({ url: req.url!, headers: req.headers, raw });
      setTimeout(() => {
        res.writeHead(200, { "content-type": "application/json" });
        if (req.url!.includes("/v1/listen")) res.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: "hello there" }] }] } }));
        else if (req.url!.includes("empty")) res.end(JSON.stringify({ text: "  " }));
        else res.end(JSON.stringify({ text: "hello there friend" }));
      }, delayMs);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const dir = mkdtempSync(join(tmpdir(), "sunspell-stt-"));
  const wav = tone(800);
  writeFileSync(join(dir, "clip.wav"), wav);
  const env = { GROQ_API_KEY: "gk", DEEPGRAM_API_KEY: "dk" };
  try {
    const cfg = {
      ...validateConfig({
        ...base,
        runs: 2,
        warmup: 0,
        suites: [
          { id: "g", kind: "stt", input: "x", provider: "groq", model: "whisper-test", language: "en", audio: "clip.wav", baseUrl: `${url}/openai/v1` },
          { id: "d", kind: "stt", input: "x", provider: "deepgram", model: "nova-test", audio: "clip.wav", baseUrl: url },
          { id: "e", kind: "stt", input: "x", provider: "openai-compatible", model: "local", audio: "clip.wav", baseUrl: `${url}/empty/v1` },
        ],
      }),
      baseDir: dir,
    };
    const run = await runAll(cfg, { env, probeNetwork: false });
    const [g, d, e] = run.suites;

    assert.equal(g!.succeeded, 2);
    assert.equal(g!.input.audio!.source, "file");
    assert.equal(run.simulated, false);
    assert.ok(g!.samples[0]!.metrics["transcript_ms"]! >= delayMs);
    assert.equal(g!.samples[0]!.metrics["transcript_words"], 3);
    const gReq = seen.find((x) => x.url.startsWith("/openai/v1/audio/transcriptions"))!;
    assert.equal(gReq.headers.authorization, "Bearer gk");
    const form = await new Request("http://x", { method: "POST", headers: { "content-type": gReq.headers["content-type"]! }, body: new Uint8Array(gReq.raw) }).formData();
    assert.equal(form.get("model"), "whisper-test");
    assert.equal(form.get("language"), "en");
    assert.equal(form.get("response_format"), "json");
    assert.equal((form.get("file") as File).size, wav.byteLength);

    assert.equal(d!.succeeded, 2);
    const dReq = seen.find((x) => x.url.startsWith("/v1/listen"))!;
    assert.equal(dReq.url, "/v1/listen?model=nova-test");
    assert.equal(dReq.headers.authorization, "Token dk");
    assert.equal(dReq.headers["content-type"], "audio/wav");
    assert.equal(dReq.raw.byteLength, wav.byteLength);

    // A local server needs no key, and an empty transcript is an error, not a fast result.
    const eReq = seen.find((x) => x.url.startsWith("/empty/"))!;
    assert.equal(eReq.headers.authorization, undefined);
    assert.equal(e!.succeeded, 0);
    assert.equal(e!.errors["protocol"], 2);
    // Keys never reach the run file.
    assert.doesNotMatch(JSON.stringify(run), /gk|dk/);
  } finally {
    server.close();
  }
});

test('speech to text with keys set to "proxy" sends no credential (OpenAI Bearer, Deepgram Token)', async () => {
  const headers: http.IncomingHttpHeaders[] = [];
  const server = http.createServer((req, res) => {
    headers.push(req.headers);
    req.resume();
    req.on("end", () => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(req.url!.includes("/v1/listen") ? JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: "hello there" }] }] } }) : JSON.stringify({ text: "hello there" }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const dir = mkdtempSync(join(tmpdir(), "sunspell-proxy-"));
  writeFileSync(join(dir, "clip.wav"), tone(300));
  try {
    const cfg = {
      ...validateConfig({
        ...base,
        runs: 1,
        warmup: 0,
        suites: [
          { id: "o", kind: "stt", input: "x", provider: "openai", model: "m", audio: "clip.wav", baseUrl: `${url}/v1` },
          { id: "d", kind: "stt", input: "x", provider: "deepgram", model: "m", audio: "clip.wav", baseUrl: url },
        ],
      }),
      baseDir: dir,
    };
    const run = await runAll(cfg, { env: { OPENAI_API_KEY: "proxy", DEEPGRAM_API_KEY: "proxy" }, probeNetwork: false });
    for (const s of run.suites) assert.equal(s.succeeded, 1, s.id);
    assert.equal(headers.length, 2);
    for (const h of headers) assert.equal(h.authorization, undefined);
  } finally {
    server.close();
  }
});
