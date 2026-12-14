import { readableError } from "./errors.ts";
import { MIN_N_FOR_TAIL } from "./stats.ts";
import type { Run, Sample, Stats, SuiteResult } from "./types.ts";

// Self-contained HTML report: no external scripts, fonts or network calls,
// so a report file can be archived, emailed or published as-is.

const C = {
  ink: "#26241F",
  muted: "#6B675E",
  line: "#E6DFCC",
  paper: "#FFFDF7",
  ivory: "#FBF7EC",
  sun: "#FFDA6A",
  llm: "#C1E1FF", // sky blue; bars are always labelled, so identity is never colour alone
  tts: "#26241F",
  stt: "#FFDA6A", // Sunshine: speech to text (hear); bars are labelled
};

export const HEADLINE: Record<SuiteResult["kind"], { metrics: string[]; label: string }> = {
  llm: { metrics: ["ttft_ms"], label: "Time to first token" },
  tts: { metrics: ["ttfa_audible_ms", "ttfb_ms"], label: "Time to first audible audio" },
  stt: { metrics: ["transcript_ms"], label: "Time to final transcript" },
  chain: { metrics: ["response_audible_ms", "response_ms"], label: "Response latency (request to first audible audio)" },
  turn: { metrics: ["turn_audible_ms", "turn_ms"], label: "Voice turn latency (caller's speech sent to first audible reply)" },
};

export const METRIC_LABELS: Record<string, string> = {
  ttft_ms: "Time to first token",
  first_sentence_ms: "Time to first complete sentence",
  total_ms: "Total stream time",
  output_chars: "Output characters",
  ttfb_ms: "Time to first audio byte",
  ttfa_audible_ms: "Time to first audible audio",
  audio_ms: "Audio duration produced",
  rtf: "Real-time factor (stream time / audio duration)",
  llm_ttft_ms: "LLM time to first token",
  llm_first_sentence_ms: "LLM time to first sentence (TTS start)",
  tts_ttfb_ms: "TTS time to first audio byte (from TTS start)",
  response_ms: "Response latency to first audio byte",
  response_audible_ms: "Response latency to first audible audio",
  llm_total_ms: "LLM total stream time",
  transcript_ms: "Time to final transcript (clip sent in one request)",
  transcript_words: "Words in transcript",
  stt_ms: "Speech-to-text: final transcript (from speech sent)",
  turn_ms: "Voice turn latency to first audio byte",
  turn_audible_ms: "Voice turn latency to first audible audio",
};

const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const ms = (x: number | undefined) => (x === undefined ? "—" : `${Math.round(x)} ms`);

/** Plain words for why a host's connection time was not measured (older run files used technical wording). */
function netNote(error: string | undefined): string {
  if (!error || /behind an HTTPS proxy|through a proxy/.test(error))
    return "connection time not measured separately: this machine reaches the provider through a proxy, so a direct handshake would not reflect the real path";
  return error;
}

export function headlineOf(s: SuiteResult): { key: string; stats: Stats } | null {
  for (const key of HEADLINE[s.kind].metrics) if (s.summary[key]) return { key, stats: s.summary[key]! };
  return null;
}

function stageLabel(s: SuiteResult): string {
  const c = s.config;
  if (s.kind === "turn")
    return `${c.stt!.provider} · ${c.stt!.model}  →  ${c.llm!.provider} · ${c.llm!.model}  →  ${c.tts!.provider} · ${c.tts!.model}`;
  if (s.kind === "chain") return `${c.llm!.provider} · ${c.llm!.model}  →  ${c.tts!.provider} · ${c.tts!.model}`;
  return `${c.provider} · ${c.model}${c.voice ? ` · voice ${c.voice}` : ""}`;
}

/** Horizontal bars: median as the bar, P95 as a tick. One hue, magnitude only. */
function compareChart(suites: SuiteResult[]): string {
  const rows = suites.map((s) => ({ s, h: headlineOf(s) })).filter((r) => r.h);
  if (rows.length === 0) return `<p class="muted">No successful samples to compare.</p>`;
  const max = Math.max(...rows.map((r) => r.h!.stats.p95)) * 1.12;
  const W = 760, labelW = 250, valueW = 150, rowH = 34;
  const plotW = W - labelW - valueW;
  const x = (v: number) => (v / max) * plotW;
  const body = rows
    .map((r, i) => {
      const y = i * rowH + 6;
      const st = r.h!.stats;
      return `<g><title>${esc(r.s.id)} — median ${ms(st.p50)}, P95 ${ms(st.p95)}, n=${st.n}</title>
<text x="0" y="${y + 15}" class="lbl">${esc(r.s.id)}</text>
<rect x="${labelW}" y="${y}" width="${plotW}" height="20" fill="transparent"/>
<path d="M${labelW},${y + 3} h${Math.max(2, x(st.p50) - 4)} a4,4 0 0 1 4,4 v6 a4,4 0 0 1 -4,4 h-${Math.max(2, x(st.p50) - 4)} z" fill="${C.sun}"/>
<line x1="${labelW + x(st.p95)}" x2="${labelW + x(st.p95)}" y1="${y}" y2="${y + 20}" stroke="${C.ink}" stroke-width="2"/>
<text x="${W}" y="${y + 15}" class="val" text-anchor="end">${ms(st.p50)} <tspan class="sub">· P95 ${ms(st.p95)}</tspan></text></g>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${W} ${rows.length * rowH + 8}" role="img" aria-label="Median and P95 comparison">${body}</svg>
<p class="legend"><span class="sw" style="background:${C.sun}"></span>Median <span class="tick"></span>P95</p>`;
}

/** Every measured sample as a dot, so the shape of the distribution is visible. */
function stripChart(s: SuiteResult, key: string, st: Stats): string {
  const vals = s.samples.filter((x) => !x.warmup && x.ok && x.metrics[key] !== undefined).map((x) => x.metrics[key]!);
  const W = 760, H = 64, pad = 8;
  const lo = 0, hi = st.max * 1.08;
  const x = (v: number) => pad + ((v - lo) / (hi - lo)) * (W - 2 * pad);
  // Deterministic vertical jitter so overlapping dots separate.
  const dots = vals
    .map((v, i) => `<circle cx="${x(v).toFixed(1)}" cy="${(18 + ((i * 7) % 18)).toFixed(1)}" r="4" fill="${C.sun}" stroke="${C.paper}" stroke-width="1.5"><title>${ms(v)}</title></circle>`)
    .join("");
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => `<text x="${x(lo + f * (hi - lo))}" y="${H - 2}" class="axis" text-anchor="${f === 0 ? "start" : f === 1 ? "end" : "middle"}">${Math.round(lo + f * (hi - lo))}</text>`)
    .join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Distribution of ${esc(METRIC_LABELS[key] ?? key)}">
<line x1="${pad}" x2="${W - pad}" y1="46" y2="46" stroke="${C.line}"/>${dots}
<line x1="${x(st.p50)}" x2="${x(st.p50)}" y1="8" y2="46" stroke="${C.ink}" stroke-width="2"><title>Median ${ms(st.p50)}</title></line>
<text x="${x(st.p50) + 5}" y="13" class="axis">median</text>${ticks}</svg>`;
}

function medianSample(s: SuiteResult, key: string, p50: number): Sample | null {
  const ok = s.samples.filter((x) => !x.warmup && x.ok && x.spans && x.metrics[key] !== undefined);
  if (!ok.length) return null;
  return ok.reduce((a, b) => (Math.abs(b.metrics[key]! - p50) < Math.abs(a.metrics[key]! - p50) ? b : a));
}

/** Waterfall of one real sample (the one nearest the median). Stages overlap. */
function waterfall(sample: Sample, endMs: number): string {
  const spans = sample.spans!;
  const W = 760, labelW = 210, valueW = 130, rowH = 26;
  const plotW = W - labelW - valueW;
  const max = endMs * 1.25;
  const x = (v: number) => (Math.min(v, max) / max) * plotW;
  const rows = spans
    .map((sp, i) => {
      const y = i * rowH + 4;
      const clipped = sp.endMs > max;
      const w = Math.max(2, x(sp.endMs) - x(sp.startMs));
      const cont = /stream/i.test(sp.label);
      return `<g><title>${esc(sp.label)}: ${Math.round(sp.startMs)} → ${Math.round(sp.endMs)} ms</title>
<text x="0" y="${y + 13}" class="lbl">${esc(sp.label)}</text>
<rect x="${labelW + x(sp.startMs)}" y="${y + 2}" width="${w}" height="14" rx="3" fill="${sp.stage === "llm" ? C.llm : sp.stage === "stt" ? C.stt : C.tts}" opacity="${cont ? 0.5 : 1}"/>
<text x="${W}" y="${y + 13}" class="val" text-anchor="end">${Math.round(sp.startMs)} → ${Math.round(sp.endMs)} ms${clipped ? " ▸" : ""}</text></g>`;
    })
    .join("");
  const mark = labelW + x(endMs);
  const h = spans.length * rowH + 8;
  return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Latency waterfall of the sample nearest the median">
<line x1="${mark}" x2="${mark}" y1="0" y2="${h}" stroke="${C.ink}" stroke-dasharray="3 3"><title>First audible audio at ${ms(endMs)}</title></line>${rows}</svg>
<p class="legend">${spans.some((sp) => sp.stage === "stt") ? `<span class="sw" style="background:${C.stt}"></span>Speech-to-text ` : ""}<span class="sw" style="background:${C.llm}"></span>Language model <span class="sw" style="background:${C.tts}"></span>Text-to-speech <span class="dash"></span>first audible audio · faded bars keep streaming after the response has started</p>`;
}

function statsTable(s: SuiteResult): string {
  const rows = Object.entries(s.summary)
    .map(([k, st]) => {
      const unit = k.endsWith("_ms") ? " ms" : "";
      const f = (v: number) => `${k.endsWith("_ms") ? Math.round(v) : v}${unit}`;
      return `<tr><td>${esc(METRIC_LABELS[k] ?? k)}<br><code>${esc(k)}</code></td><td>${f(st.p50)}</td><td>${f(st.p90)}</td><td>${f(st.p95)}</td><td>${f(st.p99)}</td><td>${f(st.min)}</td><td>${f(st.max)}</td><td>${f(st.mean)}</td><td>${f(st.stdev)}</td><td>${st.n}</td></tr>`;
    })
    .join("");
  return `<details><summary>All metrics (table)</summary><div class="scroll"><table><thead><tr><th>Metric</th><th>P50</th><th>P90</th><th>P95</th><th>P99</th><th>Min</th><th>Max</th><th>Mean</th><th>Std dev</th><th>n</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}

function suiteCard(s: SuiteResult): string {
  const h = headlineOf(s);
  const errs = Object.entries(s.errors).map(([k, n]) => `${n} ${k}`).join(", ");
  const firstErr = s.samples.find((x) => x.error)?.error;
  const net = s.network
    .map((n) => `<li><code>${esc(n.host)}</code>: ${n.medianMs !== null ? `fresh TCP + TLS handshake median ${ms(n.medianMs)} (${n.connectMs.length} probes)` : esc(netNote(n.error))}</li>`)
    .join("");
  const wf = (s.kind === "chain" || s.kind === "turn") && h ? medianSample(s, h.key, h.stats.p50) : null;
  return `<section class="card">
<h3>${esc(s.id)}${s.simulated ? ` <span class="pill">simulated</span>` : ""}</h3>
<p class="muted">${esc(stageLabel(s))} · input <code>${esc(s.input.id)}</code> (${s.input.audio ? `${(Number(s.input.audio.ms) / 1000).toFixed(1)} s ${esc(s.input.audio.source)} clip` : `${Number(s.input.chars)} chars`})</p>
<div class="tiles">
<div><span>Median</span><b>${ms(h?.stats.p50)}</b></div>
<div><span>P95${h && h.stats.n < MIN_N_FOR_TAIL ? " *" : ""}</span><b>${ms(h?.stats.p95)}</b></div>
<div><span>Success rate</span><b>${s.attempted ? Math.round(s.successRate * 100) + "%" : "—"}</b></div>
<div><span>Samples</span><b>${s.succeeded} / ${s.attempted}</b></div>
</div>
<p class="muted">Headline metric: ${esc(h ? (METRIC_LABELS[h.key] ?? h.key) : HEADLINE[s.kind].label)}.${h && h.stats.n < MIN_N_FOR_TAIL ? ` * With fewer than ${MIN_N_FOR_TAIL} samples, P95 is close to the single slowest sample.` : ""}</p>
${h ? stripChart(s, h.key, h.stats) : ""}
${wf && h ? `<h4>Waterfall — the measured sample nearest the median</h4>${waterfall(wf, wf.metrics[h.key]!)}` : ""}
${errs ? `<p class="err">Errors: ${esc(errs)}${firstErr ? ` — first: ${esc(readableError(firstErr.message))}` : ""}</p>` : ""}
${net ? `<ul class="net">${net}</ul>` : ""}
${statsTable(s)}
</section>`;
}

export function renderReport(run: Run): string {
  const groups = (["turn", "chain", "stt", "llm", "tts"] as const)
    .map((k) => ({ k, suites: run.suites.filter((s) => s.kind === k) }))
    .filter((g) => g.suites.length);
  const titles = { turn: "Full turn (speech → reply audio)", chain: "Response chain (LLM → TTS)", stt: "Speech-to-text", tts: "Text-to-speech", llm: "Language model" };
  const loc = run.environment.location;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(run.name)} — Sunspell Voice Latency Inspector</title>
<style>
:root{color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:${C.ivory};color:${C.ink};font:15px/1.5 Geist,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Inter,sans-serif}
main{max-width:860px;margin:0 auto;padding:32px 20px 64px}
header{display:flex;align-items:center;gap:10px;padding-bottom:16px;border-bottom:1px solid ${C.line}}
header b{font-size:20px;font-weight:600;letter-spacing:-.01em}header span{margin-left:auto;color:${C.muted};font-size:13px}
h1{font-size:28px;line-height:1.2;margin:28px 0 6px;letter-spacing:-.02em}h2{font-size:18px;margin:36px 0 12px}h3{font-size:16px;margin:0 0 2px}h4{font-size:13px;margin:18px 0 6px;color:${C.muted};font-weight:600}
.muted{color:${C.muted};font-size:13px;margin:4px 0}.card{background:${C.paper};border:1px solid ${C.line};border-radius:14px;padding:18px 20px;margin:12px 0}
.banner{background:#FFF3D1;border:1px solid ${C.sun};border-radius:10px;padding:10px 14px;margin:18px 0;font-size:14px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:14px 0 6px}.tiles span{display:block;color:${C.muted};font-size:12px}.tiles b{font-size:24px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
@media(max-width:560px){.tiles{grid-template-columns:repeat(2,1fr)}}
svg{width:100%;height:auto;display:block;margin:8px 0}.lbl{font-size:12.5px;fill:${C.ink}}.val{font-size:12.5px;fill:${C.ink};font-variant-numeric:tabular-nums}.sub{fill:${C.muted}}.axis{font-size:10.5px;fill:${C.muted}}
.legend{font-size:12px;color:${C.muted};margin:2px 0 0}.sw{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 5px 0 10px;vertical-align:-1px}.sw:first-child{margin-left:0}
.tick{display:inline-block;width:2px;height:12px;background:${C.ink};margin:0 6px 0 12px;vertical-align:-2px}.dash{display:inline-block;width:0;height:12px;border-left:2px dashed ${C.ink};margin:0 6px 0 12px;vertical-align:-2px}
.pill{font-size:11px;font-weight:600;background:#FFF3D1;border:1px solid ${C.sun};border-radius:99px;padding:1px 8px;vertical-align:2px}
.err{color:#9A3412;font-size:13px}.net{font-size:12.5px;color:${C.muted};padding-left:18px;margin:8px 0}
details{margin-top:10px;font-size:13px}summary{cursor:pointer;color:${C.muted}}.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;margin-top:8px;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:6px 8px;border-bottom:1px solid ${C.line};white-space:nowrap}th:first-child,td:first-child{text-align:left;white-space:normal}th{font-size:12px;color:${C.muted};font-weight:500}
code{font:12px "Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace;color:${C.muted}}
dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 16px;font-size:13px;margin:0}dt{color:${C.muted}}dd{margin:0}
footer{margin-top:40px;padding-top:16px;border-top:1px solid ${C.line};color:${C.muted};font-size:12.5px}
</style></head><body><main>
<header><svg viewBox="0 0 9 9" shape-rendering="crispEdges" style="width:26px;margin:0" aria-hidden="true" fill="${C.sun}"><rect x="0" y="0" width="1" height="1"/><rect x="4" y="0" width="1" height="1"/><rect x="8" y="0" width="1" height="1"/><rect x="1" y="1" width="1" height="1"/><rect x="7" y="1" width="1" height="1"/><rect x="3" y="2" width="1" height="1"/><rect x="4" y="2" width="1" height="1"/><rect x="5" y="2" width="1" height="1"/><rect x="2" y="3" width="1" height="1"/><rect x="6" y="3" width="1" height="1"/><rect x="0" y="4" width="1" height="1"/><rect x="2" y="4" width="1" height="1"/><rect x="6" y="4" width="1" height="1"/><rect x="8" y="4" width="1" height="1"/><rect x="2" y="5" width="1" height="1"/><rect x="6" y="5" width="1" height="1"/><rect x="3" y="6" width="1" height="1"/><rect x="4" y="6" width="1" height="1"/><rect x="5" y="6" width="1" height="1"/><rect x="1" y="7" width="1" height="1"/><rect x="7" y="7" width="1" height="1"/><rect x="0" y="8" width="1" height="1"/><rect x="4" y="8" width="1" height="1"/><rect x="8" y="8" width="1" height="1"/></svg><b>sunspell.</b><span>Voice Latency Inspector ${esc(run.tool.version)}</span></header>
<h1>${esc(run.name)}</h1>
<p class="muted">Measured from <b>${esc(loc.label)}</b>${loc.cloud || loc.region ? ` (${esc([loc.cloud, loc.region].filter(Boolean).join(" · "))})` : ""} · ${esc(run.startedAt.slice(0, 16).replace("T", " "))} UTC</p>
${run.simulated ? `<div class="banner"><b>Simulated data.</b> One or more suites used the built-in mock provider, which generates artificial delays. Nothing on this page is a measurement of a real service.</div>` : ""}
${groups.map((g) => `<h2>${titles[g.k]}</h2><section class="card"><h3>${esc(HEADLINE[g.k].label)}</h3>${compareChart(g.suites)}</section>${g.suites.map(suiteCard).join("")}`).join("")}
<h2>How this was measured</h2>
<section class="card"><dl>
<dt>Measurement client</dt><dd>${esc(loc.label)} — declared by the operator, not detected. Node ${esc(run.environment.node)}, ${esc(run.environment.platform)}/${esc(run.environment.arch)}.</dd>
<dt>Sampling</dt><dd>${run.settings.runs} measured requests per suite after ${run.settings.warmup} discarded warm-up requests, sent one at a time, ${run.settings.intervalMs} ms apart, ${run.settings.timeoutMs} ms timeout. Failed requests are counted, never dropped.</dd>
<dt>Clock</dt><dd>All times are wall-clock milliseconds on the measurement client from the moment the request is sent. They include network transit and are not provider-reported processing times.</dd>
<dt>First audible audio</dt><dd>First 10 ms window of PCM audio above −40 dBFS, so leading silence counts as waiting.</dd>
<dt>Percentiles</dt><dd>Linear interpolation (type 7). Chain and turn latency are measured end to end on one clock; they are not sums of stage medians, because stages overlap.</dd>
<dt>Not measured</dt><dd>Streaming speech-to-text (a turn sends the finished utterance in one request), end-of-turn detection, the caller's network, and playback buffering on a real device. Real user-perceived latency is higher than these numbers.</dd>
<dt>Tool</dt><dd>@sunspell/inspector ${esc(run.tool.version)}${run.tool.commit ? ` (commit ${esc(run.tool.commit)})` : ""} · run id <code>${esc(run.id)}</code></dd>
</dl></section>
<footer>Generated by Sunspell Voice Latency Inspector — free and open source. Results describe one location at one point in time; re-run from your own region before making a decision.</footer>
</main></body></html>`;
}

export function toCsv(run: Run): string {
  const head = ["run_id", "suite", "kind", "simulated", "sample", "warmup", "started_at", "ok", "error_kind", "metric", "value"];
  const q = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = [head.join(",")];
  for (const s of run.suites)
    for (const x of s.samples) {
      const base = [run.id, s.id, s.kind, s.simulated, x.index, x.warmup, x.startedAt, x.ok, x.error?.kind ?? ""];
      const entries = Object.entries(x.metrics);
      if (!entries.length) lines.push([...base, "", ""].map(q).join(","));
      for (const [k, v] of entries) lines.push([...base, k, v].map(q).join(","));
    }
  return lines.join("\n") + "\n";
}
