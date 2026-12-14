/**
 * Detects the first audible audio in a stream of 16-bit little-endian mono PCM.
 *
 * Definition (matches the convention used by Artificial Analysis and Coval):
 * the first 10 ms window whose RMS level is above -40 dBFS. Providers that
 * pad the start of a clip with silence deliver a first *byte* long before the
 * first *sound*; only the latter matters to a listener.
 */
export class AudibleDetector {
  private readonly window: number;
  private readonly threshold: number;
  private carry: number | null = null;
  private sumSq = 0;
  private count = 0;
  audible = false;

  constructor(sampleRate: number, thresholdDbfs = -40, windowMs = 10) {
    this.window = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
    this.threshold = 32768 * 10 ** (thresholdDbfs / 20);
  }

  /** Feed a chunk. Returns true if audible audio has been seen so far. */
  push(chunk: Uint8Array): boolean {
    if (this.audible) return true;
    let i = 0;
    const next = (lo: number, hi: number) => {
      let s = (hi << 8) | lo;
      if (s & 0x8000) s -= 0x10000;
      this.sumSq += s * s;
      if (++this.count === this.window) {
        if (Math.sqrt(this.sumSq / this.count) > this.threshold) this.audible = true;
        this.sumSq = 0;
        this.count = 0;
      }
    };
    if (this.carry !== null && chunk.length > 0) {
      next(this.carry, chunk[0]!);
      this.carry = null;
      i = 1;
    }
    for (; i + 1 < chunk.length && !this.audible; i += 2) next(chunk[i]!, chunk[i + 1]!);
    if (!this.audible && i < chunk.length) this.carry = chunk[i]!;
    return this.audible;
  }
}

/** Wrap 16-bit little-endian mono PCM in a WAV container. */
export function pcmToWav(pcm: Uint8Array, sampleRate: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(44 + pcm.byteLength);
  const v = new DataView(out.buffer);
  const ascii = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  v.setUint32(4, 36 + pcm.byteLength, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ascii(36, "data");
  v.setUint32(40, pcm.byteLength, true);
  out.set(pcm, 44);
  return out;
}

/** Read a 16-bit mono PCM WAV file. Throws on any other format. */
export function readWav(buf: Uint8Array): { sampleRate: number; pcm: Uint8Array; ms: number } {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = (o: number) => String.fromCharCode(buf[o]!, buf[o + 1]!, buf[o + 2]!, buf[o + 3]!);
  if (buf.byteLength < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("not a WAV file");
  let sampleRate = 0;
  let o = 12;
  while (o + 8 <= buf.byteLength) {
    const id = tag(o);
    const size = v.getUint32(o + 4, true);
    if (id === "fmt ") {
      const format = v.getUint16(o + 8, true);
      const channels = v.getUint16(o + 10, true);
      sampleRate = v.getUint32(o + 12, true);
      const bits = v.getUint16(o + 22, true);
      if (format !== 1 || channels !== 1 || bits !== 16) throw new Error("WAV must be 16-bit mono PCM");
    } else if (id === "data") {
      if (!sampleRate) throw new Error("WAV data chunk before fmt chunk");
      const pcm = buf.subarray(o + 8, Math.min(buf.byteLength, o + 8 + size));
      return { sampleRate, pcm, ms: (pcm.byteLength / 2 / sampleRate) * 1000 };
    }
    o += 8 + size + (size % 2);
  }
  throw new Error("WAV has no data chunk");
}
