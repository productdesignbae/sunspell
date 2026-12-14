import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { pcmToWav } from "../src/audio.ts";
import { ConfigError, countRequests, validateConfig } from "../src/config.ts";
import { renderReport, toCsv } from "../src/report.ts";
import { runAll } from "../src/runner.ts";

const fast = { speed: 50 };
const base = { runs: 4, warmup: 1, intervalMs: 0, timeoutMs: 3000 };
const mockTurn = {
  id: "t",
  kind: "turn",
  input: "booking-question",
  stt: { provider: "mock", model: "s", options: fast },
  llm: { provider: "mock", model: "l", options: fast },
  tts: { provider: "mock", model: "v", options: fast },
};

test("turn config: needs all three stages and the caller's speech; counts three requests per turn", () => {
  assert.throws(() => validateConfig({ ...base, suites: [{ ...mockTurn, stt: undefined }] }), /suites\[0\]\.stt/);
  assert.throws(
    () => validateConfig({ ...base, suites: [{ ...mockTurn, stt: { provider: "groq", model: "w" } }] }),
    (e: unknown) => e instanceof ConfigError && /caller's speech/.test(e.message),
  );
  const cfg = validateConfig({ ...base, suites: [{ ...mockTurn, speech: { provider: "mock", model: "t" } }] });
  assert.equal(countRequests(cfg), (4 + 1) * 3 + 1);
});

test("mock turn: one clock, stages in order, labelled simulated, grouped in the report", async () => {
  const run = await runAll(validateConfig({ ...base, name: "t", suites: [mockTurn] }), { probeNetwork: false });
  const s = run.suites[0]!;
  assert.equal(run.schema, "sunspell.run/0.3");
  assert.equal(run.simulated, true);
  assert.equal(s.succeeded, 4);
  for (const x of s.samples) {
    const m = x.metrics;
    assert.ok(m["stt_ms"]! > 0);
    // The reply cannot start before the transcript exists.
    assert.ok(m["turn_ms"]! >= m["stt_ms"]! + m["llm_first_sentence_ms"]! + m["tts_ttfb_ms"]! - 1);
    assert.ok(m["turn_audible_ms"]! >= m["turn_ms"]!);
    assert.ok(m["llm_ttft_ms"]! <= m["llm_first_sentence_ms"]!);
    assert.equal(x.spans![0]!.stage, "stt");
    assert.equal(x.spans![1]!.startMs, m["stt_ms"]);
  }
  const html = renderReport(run);
  assert.match(html, /Full turn \(speech → reply audio\)/);
  assert.match(html, /Speech-to-text/);
  assert.match(toCsv(run), /turn_audible_ms/);
});

test("real adapters: the transcript becomes the LLM prompt, and the turn is timed end to end", async () => {
  const delayMs = 50;
  const seen: { url: string; body: any }[] = [];
  const server = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(parts);
      const json = req.headers["content-type"]?.includes("json") ? JSON.parse(raw.toString()) : null;
      seen.push({ url: req.url!, body: json });
      setTimeout(() => {
        if (req.url!.endsWith("/audio/transcriptions")) {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ text: "Can I move my booking to Friday?" }));
        } else if (req.url!.endsWith("/chat/completions")) {
          res.writeHead(200, { "content-type": "text/event-stream" });
          for (const w of ["Yes, ", "Friday works. ", "Anything else?"]) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`);
          res.end("data: [DONE]\n\n");
        } else {
          res.writeHead(200, { "content-type": "application/octet-stream" });
          res.end(Buffer.from(new Int16Array(2400).fill(9000).buffer));
        }
      }, delayMs);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const dir = mkdtempSync(join(tmpdir(), "sunspell-turn-"));
  const pcm = new Int16Array(16000 * 0.6).fill(4000);
  writeFileSync(join(dir, "clip.wav"), pcmToWav(new Uint8Array(pcm.buffer), 16000));
  try {
    const cfg = {
      ...validateConfig({
        ...base,
        runs: 2,
        warmup: 0,
        suites: [
          {
            id: "live",
            kind: "turn",
            input: "x",
            audio: "clip.wav",
            stt: { provider: "groq", model: "whisper-test", baseUrl: `${url}/openai/v1` },
            llm: { provider: "openai", model: "llm-test", baseUrl: `${url}/v1` },
            tts: { provider: "openai", model: "tts-test", voice: "v", baseUrl: `${url}/v1` },
          },
        ],
      }),
      baseDir: dir,
    };
    const run = await runAll(cfg, { env: { GROQ_API_KEY: "gk", OPENAI_API_KEY: "ok" }, probeNetwork: false });
    const s = run.suites[0]!;
    assert.equal(run.simulated, false);
    assert.equal(s.succeeded, 2, JSON.stringify(s.samples[0]!.error));
    const chat = seen.find((x) => x.url.endsWith("/chat/completions"))!;
    assert.equal(chat.body.messages.at(-1).content, "Can I move my booking to Friday?");
    const m = s.samples[0]!.metrics;
    // Three sequential server delays: transcript, first LLM text, first audio.
    assert.ok(m["stt_ms"]! >= delayMs);
    assert.ok(m["turn_ms"]! >= 3 * delayMs, `turn ${m["turn_ms"]}`);
    assert.ok(m["turn_audible_ms"]! >= m["turn_ms"]!);
    assert.equal(m["transcript_words"], 7);
  } finally {
    server.close();
  }
});
