import type { Stats } from "./types.ts";

/**
 * Percentile by linear interpolation between closest ranks
 * (Hyndman & Fan type 7 — the default in NumPy, R and Excel's PERCENTILE.INC).
 * `sorted` must be ascending and non-empty.
 */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) throw new Error("percentile of empty sample");
  if (p <= 0) return sorted[0]!;
  if (p >= 100) return sorted[sorted.length - 1]!;
  const rank = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  const a = sorted[lo]!;
  const b = sorted[hi]!;
  return a + (b - a) * (rank - lo);
}

export function summarize(values: readonly number[]): Stats | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const variance =
    v.length > 1 ? v.reduce((s, x) => s + (x - mean) ** 2, 0) / (v.length - 1) : 0;
  const r = (x: number) => Math.round(x * 100) / 100;
  return {
    n: v.length,
    min: r(v[0]!),
    p50: r(percentile(v, 50)),
    p90: r(percentile(v, 90)),
    p95: r(percentile(v, 95)),
    p99: r(percentile(v, 99)),
    max: r(v[v.length - 1]!),
    mean: r(mean),
    stdev: r(Math.sqrt(variance)),
  };
}

/** Below this sample size a P95 is essentially the maximum; reports flag it. */
export const MIN_N_FOR_TAIL = 20;
