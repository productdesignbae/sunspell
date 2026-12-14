#!/usr/bin/env node
// A local, open-source text-to-speech server for trying the "on your machine"
// path without any account or key. It speaks the OpenAI speech protocol
// (POST /v1/audio/speech, response_format "pcm": 24 kHz 16-bit mono), so the
// Inspector measures it with provider "openai-compatible".
//
// It runs eSpeak NG (GPL-3.0, installed separately) and ffmpeg. eSpeak is a
// fast, robotic formant synthesiser: useful to prove the local path, not a
// voice to ship. Real local voices (Kokoro, Orpheus) use the same protocol.
//
//   sudo apt-get install espeak-ng ffmpeg      (macOS: brew install espeak-ng ffmpeg)
//   node packages/inspector/tools/espeak-tts-server.ts      # listens on 127.0.0.1:8880
import { spawn } from "node:child_process";
import http from "node:http";

const port = Number(process.env.PORT ?? 8880);

http
  .createServer((req, res) => {
    if (req.method !== "POST" || !req.url?.endsWith("/audio/speech")) {
      res.writeHead(404, { "content-type": "application/json" }).end('{"error":"POST /v1/audio/speech"}');
      return;
    }
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body: { input?: string; voice?: string };
      try {
        body = JSON.parse(raw);
      } catch {
        return void res.writeHead(400).end('{"error":"invalid JSON"}');
      }
      if (!body.input) return void res.writeHead(400).end('{"error":"input is required"}');
      // espeak-ng writes a WAV to stdout; ffmpeg turns it into raw 24 kHz PCM as it arrives.
      const espeak = spawn("espeak-ng", ["-v", body.voice || "en-us", "-s", "165", "--stdout", body.input]);
      const ffmpeg = spawn("ffmpeg", ["-nostdin", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "24000", "-f", "s16le", "pipe:1"]);
      espeak.stdout.pipe(ffmpeg.stdin);
      res.writeHead(200, { "content-type": "application/octet-stream" });
      ffmpeg.stdout.pipe(res);
      const fail = (e: Error) => (res.headersSent ? res.destroy(e) : res.writeHead(500).end(JSON.stringify({ error: e.message })));
      espeak.on("error", fail);
      ffmpeg.on("error", fail);
    });
  })
  .listen(port, "127.0.0.1", () => console.error(`eSpeak NG speech server on http://127.0.0.1:${port}/v1 (OpenAI speech protocol, 24 kHz PCM)`));
