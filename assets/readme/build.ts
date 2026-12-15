// Builds the animated README images (light and dark) from a REAL published run file.
// No number is typed by hand: every figure comes from results/sunspell/*-full-turn.json.
// GitHub shows SVG through <img>, so animation is CSS inside each SVG (no scripts).
// Run: node assets/readme/build.ts
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const runFile = readdirSync(join(root, "results/sunspell")).filter((f) => f.endsWith("-full-turn.json")).sort().at(-1)!;
const run = JSON.parse(readFileSync(join(root, "results/sunspell", runFile), "utf8"));

type Stack = { label: string; models: string[]; stt: number; think: number; audible: number };
const stacks: Stack[] = run.suites
  .map((s: any) => {
    const sm = s.summary;
    const models = [s.config?.stt?.model, s.config?.llm?.model, s.config?.tts?.model].filter(Boolean).map((m: string) => m.split("/").pop()!) as string[];
    return {
      label: s.id,
      models: models.length ? models : String(s.id).split("+"),
      stt: Math.round(sm.stt_ms.p50),
      think: Math.round(sm.llm_ttft_ms.p50),
      audible: Math.round(sm.turn_audible_ms.p50),
    };
  })
  .sort((a: Stack, b: Stack) => a.audible - b.audible);
const best = stacks[0]!;
const tested = new Date(run.startedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const SUN = "M0 0h1v1H0zM4 0h1v1H4zM8 0h1v1H8zM1 1h1v1H1zM7 1h1v1H7zM3 2h3v1H3zM2 3h1v1H2zM6 3h1v1H6zM0 4h1v1H0zM2 4h1v1H2zM6 4h1v1H6zM8 4h1v1H8zM2 5h1v1H2zM6 5h1v1H6zM3 6h3v1H3zM1 7h1v1H1zM7 7h1v1H7zM0 8h1v1H0zM4 8h1v1H4zM8 8h1v1H8z";
const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI","Helvetica Neue",Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

type Theme = { bg1: string; bg2: string; ink: string; muted: string; line: string; sun: string; sky: string; card: string; speak: string };
const THEMES: Record<"light" | "dark", Theme> = {
  light: { bg1: "#FFFDF7", bg2: "#FFF0C2", ink: "#26241F", muted: "#6B675E", line: "#E6DFCC", sun: "#FFDA6A", sky: "#9FCBFF", card: "#FFFFFF", speak: "#26241F" },
  dark: { bg1: "#191815", bg2: "#2A2517", ink: "#FBF7EC", muted: "#B9B2A2", line: "#3A362D", sun: "#FFDA6A", sky: "#8FC3FF", card: "#22211D", speak: "#FBF7EC" },
};

function hero(t: Theme): string {
  const W = 1200, H = 440;
  const x0 = 640, x1 = 1140, max = Math.max(...stacks.map((s) => s.audible));
  const scale = (ms: number) => ((x1 - x0 - 80) * ms) / max;
  const rows = stacks.slice(0, 4).map((s, i) => {
    const y = 150 + i * 62;
    const w = scale(s.audible);
    const delay = (0.3 + i * 0.25).toFixed(2);
    const name = esc(s.models.join(" → "));
    return `<g class="row" style="animation-delay:${delay}s">
  <text x="${x0}" y="${y - 10}" class="m" font-size="13">${name}</text>
  <rect x="${x0}" y="${y}" width="${(x1 - x0).toFixed(0)}" height="14" rx="7" fill="${t.line}"/>
  <rect class="bar" x="${x0}" y="${y}" width="${w.toFixed(1)}" height="14" rx="7" fill="${i === 0 ? t.sun : t.muted}" style="animation-delay:${delay}s"/>
  <text class="val" x="${(x0 + w + 10).toFixed(1)}" y="${y + 12}" font-size="14" font-weight="700" fill="${t.ink}" style="animation-delay:${(Number(delay) + 1.1).toFixed(2)}s">${s.audible} ms</text>
</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sunspell Voice Latency Inspector. Real full voice turns measured ${tested}: fastest ${best.audible} ms from the end of speech to the first audible reply.">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>
<radialGradient id="glow" cx="0.85" cy="0.1" r="0.6"><stop offset="0" stop-color="${t.sun}" stop-opacity=".45"/><stop offset="1" stop-color="${t.sun}" stop-opacity="0"/></radialGradient>
</defs>
<style>
text{font-family:${FONT};fill:${t.ink}} .m{font-family:${MONO};fill:${t.muted}}
.bar{transform-box:fill-box;transform-origin:left center;animation:grow 7s cubic-bezier(.2,.8,.2,1) infinite}
.val{opacity:0;animation:fade 7s ease infinite}
.sun{transform-box:fill-box;transform-origin:center;animation:spin 24s linear infinite}
.pulse{animation:pulse 2.4s ease-in-out infinite}
@keyframes grow{0%{transform:scaleX(0)}22%{transform:scaleX(1)}88%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes fade{0%,15%{opacity:0}25%,88%{opacity:1}100%{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.bar,.val,.sun,.pulse{animation:none!important;opacity:1;transform:none}}
</style>
<rect width="${W}" height="${H}" rx="28" fill="url(#bg)"/>
<rect width="${W}" height="${H}" rx="28" fill="url(#glow)"/>
<g transform="translate(56,56)"><g class="pulse"><path d="${SUN}" fill="${t.ink}" transform="scale(5)"/></g></g>
<text x="112" y="88" font-size="34" font-weight="700" letter-spacing="-0.5">sunspell.</text>
<text x="56" y="176" font-size="15" font-weight="700" letter-spacing="2" fill="${t.muted}" style="fill:${t.muted}">VOICE LATENCY INSPECTOR · OPEN SOURCE</text>
<text x="56" y="232" font-size="44" font-weight="800" letter-spacing="-1">Where does a voice</text>
<text x="56" y="284" font-size="44" font-weight="800" letter-spacing="-1">AI's response time go?</text>
<text x="56" y="330" font-size="18" style="fill:${t.muted}">Every stage on one clock. Your keys, your region.</text>
<circle class="pulse" cx="64" cy="380" r="6" fill="${t.sun}"/>
<text x="80" y="386" font-size="15" style="fill:${t.muted}">Real runs, ${esc(tested)} · from end of speech to first audible reply</text>
<text x="${x0}" y="104" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">FULL VOICE TURN · MEDIAN</text>
${rows.join("\n")}
</svg>`;
}

function turn(t: Theme): string {
  const W = 1200, H = 300;
  const x0 = 80, x1 = 1120;
  const total = Math.ceil((best.audible * 1.12) / 100) * 100;
  const X = (ms: number) => x0 + ((x1 - x0) * ms) / total;
  const hearEnd = best.stt, thinkEnd = best.stt + best.think, audible = best.audible;
  const seg = (from: number, to: number, y: number, color: string, label: string, ms: number, d: number) =>
    `<g><rect class="seg" x="${X(from).toFixed(1)}" y="${y}" width="${(X(to) - X(from)).toFixed(1)}" height="30" rx="15" fill="${color}" style="animation-delay:${d}s"/>
<text class="lab" x="${(X(from) + 14).toFixed(1)}" y="${y + 20}" font-size="14" font-weight="700" fill="${color === t.speak ? t.bg1 : "#26241F"}" style="fill:${color === t.speak ? t.bg1 : "#26241F"};animation-delay:${d + 0.4}s">${label} · ${ms} ms</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="One voice turn on one clock: hear ${best.stt} ms, think ${best.think} ms, first audible reply at ${audible} ms.">
<style>
text{font-family:${FONT};fill:${t.ink}}
.seg{transform-box:fill-box;transform-origin:left center;animation:grow 8s cubic-bezier(.3,.7,.2,1) infinite}
.lab{opacity:0;animation:fade 8s ease infinite}
.head{animation:sweep 8s linear infinite}
.done{opacity:0;animation:done 8s ease infinite}
@keyframes grow{0%,4%{transform:scaleX(0)}18%,90%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes fade{0%,10%{opacity:0}20%,90%{opacity:1}100%{opacity:0}}
@keyframes sweep{0%{transform:translateX(0)}60%,100%{transform:translateX(${(X(audible) - x0).toFixed(1)}px)}}
@keyframes done{0%,58%{opacity:0}64%,92%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.seg,.lab,.head,.done{animation:none!important;opacity:1;transform:none}}
</style>
<rect width="${W}" height="${H}" rx="24" fill="${t.card}" stroke="${t.line}"/>
<text x="${x0}" y="52" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">ONE VOICE TURN, ONE CLOCK · ${esc(best.models.join(" → "))}</text>
<line x1="${x0}" y1="226" x2="${x1}" y2="226" stroke="${t.line}" stroke-width="2"/>
${[0, 250, 500, 750, 1000, 1250, 1500].filter((v) => v <= total).map((v) => `<line x1="${X(v).toFixed(1)}" y1="220" x2="${X(v).toFixed(1)}" y2="232" stroke="${t.line}" stroke-width="2"/><text x="${X(v).toFixed(1)}" y="254" font-size="12" text-anchor="middle" style="fill:${t.muted}">${v} ms</text>`).join("")}
${seg(0, hearEnd, 84, t.sun, "Hear", best.stt, 0.2)}
${seg(hearEnd, thinkEnd, 128, t.sky, "Think", best.think, 1.2)}
${seg(thinkEnd, audible, 172, t.speak, "Speak", audible - thinkEnd, 2.2)}
<g class="head"><line x1="${x0}" y1="72" x2="${x0}" y2="232" stroke="${t.sun}" stroke-width="3"/><circle cx="${x0}" cy="72" r="6" fill="${t.sun}"/></g>
<g class="done"><text x="${(X(audible) + 14).toFixed(1)}" y="120" font-size="40" font-weight="800">${audible} ms</text>
<text x="${(X(audible) + 14).toFixed(1)}" y="146" font-size="14" style="fill:${t.muted}">first audible reply</text></g>
<text x="${x0}" y="284" font-size="13" style="fill:${t.muted}">Median of real requests, ${esc(tested)}. Stages overlap in a real turn; the Inspector times the whole wait, not a sum of parts.</text>
</svg>`;
}

function button(t: Theme, label: string, icon: "star" | "sun" | "book" | "hf", primary: boolean, width: number): string {
  const H = 44;
  const fill = primary ? t.sun : t.card;
  const ink = primary ? "#26241F" : t.ink;
  const icons = {
    star: `<path class="tw" d="M22 11l3.1 6.3 6.9 1-5 4.9 1.2 6.9L22 26.8l-6.2 3.3 1.2-6.9-5-4.9 6.9-1z" fill="${ink}"/>`,
    sun: `<path d="${SUN}" fill="${ink}" transform="translate(13,13) scale(2)"/>`,
    book: `<path d="M13 14h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2h-8zM31 14h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`,
    hf: `<circle cx="22" cy="22" r="9" fill="none" stroke="${ink}" stroke-width="2"/><circle cx="19" cy="20" r="1.4" fill="${ink}"/><circle cx="25" cy="20" r="1.4" fill="${ink}"/><path d="M18.5 24.5q3.5 3 7 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="${esc(label)}">
<style>text{font-family:${FONT}} .tw{transform-box:fill-box;transform-origin:center;animation:tw 3s ease-in-out infinite} .sh{animation:sh 3.5s ease-in-out infinite}
@keyframes tw{0%,70%,100%{transform:scale(1)}80%{transform:scale(1.25) rotate(12deg)}90%{transform:scale(.95)}}
@keyframes sh{0%,60%{transform:translateX(-80px)}100%{transform:translateX(${width + 80}px)}}
@media (prefers-reduced-motion:reduce){.tw,.sh{animation:none!important}}</style>
<defs><clipPath id="c"><rect width="${width}" height="${H}" rx="22"/></clipPath><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<g clip-path="url(#c)"><rect width="${width}" height="${H}" rx="22" fill="${fill}" stroke="${primary ? "none" : t.line}" stroke-width="2"/>${primary ? `<rect class="sh" x="0" y="0" width="60" height="${H}" fill="url(#g)"/>` : ""}</g>
${icons[icon]}
<text x="40" y="28" font-size="16" font-weight="700" fill="${ink}">${esc(label)}</text>
</svg>`;
}


const PROVIDERS = {
  stt: ["OpenAI", "Groq", "Deepgram"],
  llm: ["OpenAI", "Groq", "Anthropic"],
  tts: ["OpenAI", "Cartesia", "ElevenLabs", "Deepgram"],
};

function framework(t: Theme): string {
  const W = 1200, H = 560;
  const box = (x: number, y: number, w: number, h: number, r = 18, fill = t.card) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${t.line}" stroke-width="2"/>`;
  const chip = (x: number, y: number, label: string, fill: string, ink: string) => {
    const w = 18 + label.length * 7.2;
    return `<rect x="${x}" y="${y}" width="${w.toFixed(0)}" height="26" rx="13" fill="${fill}"/><text x="${x + 8}" y="${y + 17}" font-size="12" font-weight="600" style="fill:${ink}">${esc(label)}</text>`;
  };
  const inputs = [["Your keys", ".env, never uploaded"], ["A config", "models, inputs, runs"], ["Audio or text", "clips or prompts"], ["Your region", "where you run it"]];
  const outputs = [["run.json", "every sample, every setting"], ["HTML report", "waterfall, percentiles"], ["CSV", "for your own analysis"], ["Inspector view", "open the run on sunspell.co"]];
  const card = (x: number, y: number, [a, b]: string[], i: number, side: "in" | "out") =>
    `<g class="pop" style="animation-delay:${(side === "in" ? 0 : 2.2) + i * 0.15}s">${box(x, y, 230, 64, 16)}<text x="${x + 18}" y="${y + 28}" font-size="16" font-weight="700">${esc(a)}</text><text x="${x + 18}" y="${y + 49}" font-size="13" style="fill:${t.muted}">${esc(b)}</text></g>`;
  const ex = 380, ew = 470, ey = 110, eh = 340;
  const flow = (y: number, from: number, to: number, d: number) =>
    `<path d="M${from} ${y} C ${from + 50} ${y}, ${to - 50} ${ey + eh / 2}, ${to} ${ey + eh / 2}" fill="none" stroke="${t.line}" stroke-width="2"/>` +
    `<circle r="5" fill="${t.sun}"><animateMotion dur="2.6s" begin="${d}s" repeatCount="indefinite" path="M${from} ${y} C ${from + 50} ${y}, ${to - 50} ${ey + eh / 2}, ${to} ${ey + eh / 2}"/></circle>`;
  const flowOut = (y: number, from: number, to: number, d: number) =>
    `<path d="M${from} ${ey + eh / 2} C ${from + 50} ${ey + eh / 2}, ${to - 50} ${y}, ${to} ${y}" fill="none" stroke="${t.line}" stroke-width="2"/>` +
    `<circle r="5" fill="${t.sky}"><animateMotion dur="2.6s" begin="${d}s" repeatCount="indefinite" path="M${from} ${ey + eh / 2} C ${from + 50} ${ey + eh / 2}, ${to - 50} ${y}, ${to} ${y}"/></circle>`;
  const stage = (y: number, label: string, color: string, provs: string[], d: number) => {
    let x = ex + 118;
    const chips = provs.map((p) => {
      const c = chip(x, y + 7, p, t.bg2, t.ink);
      x += 26 + p.length * 7.2;
      return c;
    });
    return `<g class="pop" style="animation-delay:${d}s"><rect x="${ex + 20}" y="${y}" width="86" height="40" rx="20" fill="${color}"/><text x="${ex + 63}" y="${y + 26}" font-size="14" font-weight="800" text-anchor="middle" style="fill:${color === t.speak ? t.bg1 : "#26241F"}">${label}</text>${chips.join("")}</g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="How the Voice Latency Inspector works: you bring your keys, a config, audio or text and your region; the engine times speech to text, the language model and text to speech on one clock; you get a run file with every sample, an HTML report, a CSV and the Inspector view.">
<style>
text{font-family:${FONT};fill:${t.ink}} .m{font-family:${MONO}}
.pop{opacity:0;animation:pop 9s ease infinite}
.tick{transform-box:fill-box;transform-origin:center;animation:spin 6s linear infinite}
@keyframes pop{0%{opacity:0;transform:translateY(6px)}8%,92%{opacity:1;transform:none}100%{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.pop,.tick{animation:none!important;opacity:1;transform:none}}
</style>
<rect width="${W}" height="${H}" rx="28" fill="${t.bg1}" stroke="${t.line}"/>
<text x="40" y="64" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">YOU BRING</text>
<text x="${ex}" y="64" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">THE INSPECTOR</text>
<text x="${W - 270}" y="64" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">YOU GET</text>
${inputs.map((c, i) => flow(140 + i * 90, 270, ex, i * 0.4)).join("\n")}
${outputs.map((c, i) => flowOut(140 + i * 90, ex + ew, W - 270, 1.3 + i * 0.4)).join("\n")}
${inputs.map((c, i) => card(40, 108 + i * 90, c, i, "in")).join("\n")}
${outputs.map((c, i) => card(W - 270, 108 + i * 90, c, i, "out")).join("\n")}
${box(ex, ey, ew, eh, 24, t.card)}
<g transform="translate(${ex + 22},${ey + 22})"><path d="${SUN}" fill="${t.ink}" transform="scale(3)"/></g>
<text x="${ex + 62}" y="${ey + 44}" font-size="20" font-weight="800">One clock</text>
<g transform="translate(${ex + ew - 46},${ey + 34})"><circle r="14" fill="none" stroke="${t.line}" stroke-width="3"/><line class="tick" x1="0" y1="0" x2="0" y2="-10" stroke="${t.sun}" stroke-width="3" stroke-linecap="round"/></g>
${stage(ey + 72, "Hear", t.sun, PROVIDERS.stt, 0.6)}
${stage(ey + 124, "Think", t.sky, PROVIDERS.llm, 1.0)}
${stage(ey + 176, "Speak", t.speak, PROVIDERS.tts, 1.4)}
<text x="${ex + 20}" y="${ey + 262}" font-size="13" style="fill:${t.muted}">Warm-ups not counted · errors counted, never dropped</text>
<text x="${ex + 20}" y="${ey + 284}" font-size="13" style="fill:${t.muted}">Median, P90, P95, P99 · first audible sound (&gt; −40 dBFS)</text>
<text x="${ex + 20}" y="${ey + 306}" font-size="13" style="fill:${t.muted}">Local models too: any OpenAI-compatible endpoint</text>
<text x="40" y="${H - 34}" font-size="13" style="fill:${t.muted}">Zero runtime dependencies · Node.js 22 · Apache-2.0 · provider names are their owners' trademarks, used only to say what is measured</text>
</svg>`;
}

const KINDS: [string, string, string, string[]][] = [
  ["stt", "Speech to text", "Hear", ["transcript_ms", "rtf", "transcript_words"]],
  ["llm", "Language model", "Think", ["ttft_ms", "first_sentence_ms", "total_ms"]],
  ["tts", "Text to speech", "Speak", ["ttfb_ms", "ttfa_audible_ms", "rtf"]],
  ["chain", "Response chain", "Think → Speak", ["llm_first_sentence_ms", "response_audible_ms"]],
  ["turn", "Full voice turn", "Hear → Think → Speak", ["stt_ms", "llm_ttft_ms", "turn_audible_ms"]],
];

function kinds(t: Theme): string {
  const W = 1200, H = 250, cw = 212, gap = 15, x0 = 40;
  const cards = KINDS.map(([k, name, flow, metrics], i) => {
    const x = x0 + i * (cw + gap);
    const head = i === 4;
    return `<g class="pop" style="animation-delay:${i * 0.25}s"><rect x="${x}" y="60" width="${cw}" height="160" rx="18" fill="${head ? t.sun : t.card}" stroke="${head ? t.sun : t.line}" stroke-width="2"/>
<text x="${x + 16}" y="92" class="m" font-size="13" style="fill:${head ? "#26241F" : t.muted}">kind: "${k}"</text>
<text x="${x + 16}" y="120" font-size="18" font-weight="800" style="fill:${head ? "#26241F" : t.ink}">${esc(name)}</text>
<text x="${x + 16}" y="142" font-size="13" style="fill:${head ? "#26241F" : t.muted}">${esc(flow)}</text>
${metrics.map((m, j) => `<text x="${x + 16}" y="${170 + j * 18}" class="m" font-size="12" style="fill:${head ? "#26241F" : t.ink}">${esc(m)}</text>`).join("")}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Five kinds of test: speech to text, language model, text to speech, response chain, and the full voice turn, each with its metric names.">
<style>text{font-family:${FONT};fill:${t.ink}} .m{font-family:${MONO}}
.pop{opacity:0;animation:pop 8s ease infinite}
@keyframes pop{0%{opacity:0;transform:translateY(8px)}8%,92%{opacity:1;transform:none}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.pop{animation:none!important;opacity:1;transform:none}}</style>
<text x="${x0}" y="38" font-size="15" font-weight="700" letter-spacing="1.5" style="fill:${t.muted}">FIVE KINDS OF TEST · METRIC NAMES ARE A PUBLIC CONTRACT (docs/METHODOLOGY.md)</text>
${cards.join("\n")}
</svg>`;
}

const out: Record<string, string> = {};
for (const mode of ["light", "dark"] as const) {
  const t = THEMES[mode];
  out[`hero-${mode}.svg`] = hero(t);
  out[`turn-${mode}.svg`] = turn(t);
  out[`framework-${mode}.svg`] = framework(t);
  out[`kinds-${mode}.svg`] = kinds(t);
  out[`btn-star-${mode}.svg`] = button(t, "Star on GitHub", "star", true, 186);
  out[`btn-site-${mode}.svg`] = button(t, "sunspell.co", "sun", false, 152);
  out[`btn-docs-${mode}.svg`] = button(t, "Docs", "book", false, 100);
  out[`btn-hf-${mode}.svg`] = button(t, "Hugging Face", "hf", false, 168);
}
for (const [name, svg] of Object.entries(out)) writeFileSync(join(here, name), svg + "\n");
console.log(`wrote ${Object.keys(out).length} images from ${runFile}: fastest ${best.audible} ms`);
