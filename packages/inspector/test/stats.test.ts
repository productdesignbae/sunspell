import { test } from "node:test";
import assert from "node:assert/strict";
import { percentile, summarize } from "../src/stats.ts";
import { AudibleDetector } from "../src/audio.ts";

test("percentile uses linear interpolation (type 7)", () => {
  const v = [10, 20, 30, 40, 50];
  assert.equal(percentile(v, 50), 30);
  assert.equal(percentile(v, 25), 20);
  assert.equal(percentile(v, 95), 48);
  assert.equal(percentile(v, 0), 10);
  assert.equal(percentile(v, 100), 50);
  assert.equal(percentile([7], 95), 7);
});

test("summarize ignores non-finite values and returns null when empty", () => {
  assert.equal(summarize([]), null);
  const s = summarize([3, 1, 2, NaN, Infinity])!;
  assert.deepEqual([s.n, s.min, s.p50, s.max, s.mean, s.stdev], [3, 1, 2, 3, 2, 1]);
});

function pcm(samples: number[]) {
  return new Uint8Array(new Int16Array(samples).buffer);
}

test("audible detector ignores silence and low-level noise", () => {
  const d = new AudibleDetector(1000); // 10-sample windows
  assert.equal(d.push(pcm(new Array(50).fill(0))), false);
  assert.equal(d.push(pcm(new Array(50).fill(100))), false); // about -50 dBFS
  assert.equal(d.push(pcm(new Array(10).fill(8000))), true);
});

test("audible detector handles samples split across odd chunk boundaries", () => {
  const bytes = pcm(new Array(30).fill(8000));
  const d = new AudibleDetector(1000);
  let hit = false;
  for (let i = 0; i < bytes.length; i += 3) hit = d.push(bytes.subarray(i, i + 3)) || hit;
  assert.equal(hit, true);
  // If byte order were mishandled, 8000 (0x1F40) would decode as 16415 and still
  // be audible, so also check that silence stays silent through odd chunking.
  const quiet = new AudibleDetector(1000);
  const zeros = pcm(new Array(30).fill(0));
  for (let i = 0; i < zeros.length; i += 3) assert.equal(quiet.push(zeros.subarray(i, i + 3)), false);
});
