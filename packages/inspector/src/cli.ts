#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { ConfigError, countRequests, loadConfig, validateConfig } from "./config.ts";
import { hintFor, preflight } from "./preflight.ts";
import { llmAdapters, sttAdapters, ttsAdapters } from "./providers/index.ts";
import { headlineOf, renderReport, toCsv } from "./report.ts";
import { DEMO_CONFIG } from "./demo.ts";
import { runAll, VERSION } from "./runner.ts";
import type { Run } from "./types.ts";

const HELP = `sunspell ${VERSION} — Voice Latency Inspector

Usage
  sunspell init [use-case] [-o config.json]   start from a ready-made config (list them with no argument)
  sunspell check <config.json> [--only a,b]    check a config: request count, keys, placeholders (sends nothing)
  sunspell run <config.json> [--only a,b] [-o run.json] [--report report.html] [--csv samples.csv]
  sunspell report <run.json> [-o report.html]
  sunspell export <run.json> [-o samples.csv]
  sunspell demo [-o out/]          simulated run with the mock provider (no keys, no cost)
  sunspell providers               list supported providers and their key variables

API keys are read from environment variables only (see .env.example).
Load a local .env with:  node --env-file=.env src/cli.ts run ...
`;

function write(path: string, data: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  console.error(`wrote ${path}`);
}

function printSummary(run: Run) {
  for (const s of run.suites) {
    const h = headlineOf(s);
    const tag = s.simulated ? " [simulated]" : "";
    console.log(
      h
        ? `${s.id}${tag}: ${h.key} p50 ${Math.round(h.stats.p50)} ms · p95 ${Math.round(h.stats.p95)} ms · ${s.succeeded}/${s.attempted} ok`
        : `${s.id}${tag}: no successful samples (${s.samples.find((x) => x.error)?.error?.message ?? "unknown error"})\n  → ${hintFor(s.samples.find((x) => x.error)?.error) || "see the run file for every error"}`,
    );
  }
}



async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: "string", short: "o" },
      report: { type: "string" },
      csv: { type: "string" },
      yes: { type: "boolean", short: "y" },
      only: { type: "string" },
      quiet: { type: "boolean", short: "q" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [cmd, file] = positionals;
  if (values.help || !cmd) return void console.log(HELP);

  if (cmd === "providers") {
    for (const [kind, reg] of [["stt", sttAdapters], ["llm", llmAdapters], ["tts", ttsAdapters]] as const)
      for (const a of Object.values(reg)) console.log(`${kind}\t${a.id}\t${a.envKey ?? "(no key — simulated)"}`);
    return;
  }

  if (cmd === "demo") {
    const dir = values.out ?? "out";
    const run = await runAll(validateConfig(DEMO_CONFIG), { onProgress: values.quiet ? undefined : (m) => console.error(m) });
    write(`${dir}/demo-run.json`, JSON.stringify(run, null, 2));
    write(`${dir}/demo-report.html`, renderReport(run));
    printSummary(run);
    console.log("\nThis was SIMULATED data from the mock provider, not a benchmark.");
    return;
  }

  if (cmd === "init") {
    const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "examples");
    const templates = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => basename(f, ".json"));
    if (!file) {
      console.log("Ready-made configs (sunspell init <name>):\n");
      for (const t of templates) console.log(`  ${t.padEnd(26)} ${JSON.parse(readFileSync(join(dir, `${t}.json`), "utf8")).name}`);
      return;
    }
    if (!templates.includes(file)) throw new ConfigError(`no template "${file}". Choose one of: ${templates.join(", ")}`);
    const out = resolve(values.out ?? `${file}.json`);
    if (existsSync(out) && !values.yes) throw new ConfigError(`${relative(".", out)} already exists. Use -o to choose another name, or -y to overwrite.`);
    const cfg = JSON.parse(readFileSync(join(dir, `${file}.json`), "utf8"));
    // Keep clip paths working from the new location.
    for (const s of cfg.suites) if (s.audio) s.audio = relative(dirname(out), resolve(dir, s.audio)) || s.audio;
    write(out, JSON.stringify(cfg, null, 2) + "\n");
    const v = validateConfig(cfg);
    console.log(`\n${cfg.name}\n${v.suites.length} suites, ${countRequests(v)} provider requests per run.\nNext:\n  1. Edit ${relative(".", out)}: set location.label to where you run it${/PIN-EXACT|YOUR-|VOICE-/.test(JSON.stringify(cfg)) ? ", and replace every placeholder model id" : ""}.\n  2. node packages/inspector/src/cli.ts check ${relative(".", out)}\n  3. node --env-file=.env packages/inspector/src/cli.ts run ${relative(".", out)} -o run.json --report report.html`);
    return;
  }

  if (!file) throw new ConfigError(`"${cmd}" needs a file argument\n\n${HELP}`);
  if (!existsSync(file)) throw new ConfigError(`cannot find "${file}". Check the path, or create a config with: sunspell init`);

  const pick = (cfg: ReturnType<typeof loadConfig>) => {
    if (!values.only) return cfg;
    const ids = values.only.split(",").map((x) => x.trim());
    const unknown = ids.filter((id) => !cfg.suites.some((s) => s.id === id));
    if (unknown.length) throw new ConfigError(`--only: no suite called ${unknown.join(", ")}. Suites: ${cfg.suites.map((s) => s.id).join(", ")}`);
    return { ...cfg, suites: cfg.suites.filter((s) => ids.includes(s.id)) };
  };

  if (cmd === "check") {
    const cfg = pick(loadConfig(file));
    const problems = preflight(cfg, process.env);
    console.log(`${cfg.name}: ${cfg.suites.length} suites, ${countRequests(cfg)} provider requests per run, measured from "${cfg.location.label}".`);
    if (problems.length) {
      console.log(`\nNot ready yet:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
      process.exitCode = 1;
    } else console.log("Ready to run.");
    return;
  }

  if (cmd === "run") {
    const cfg = pick(loadConfig(file));
    const problems = preflight(cfg, process.env);
    if (problems.length) {
      // Stop before sending anything: every request would fail the same way.
      console.error(`Not ready to run, nothing was sent:\n${problems.map((p) => `  - ${p}`).join("\n")}\nTo run only the suites that are ready, add --only <suite ids> (suites: ${cfg.suites.map((s) => s.id).join(", ")}).`);
      process.exitCode = 1;
      return;
    }
    console.error(`${cfg.name}: ${cfg.suites.length} suites, ${countRequests(cfg)} provider requests (billed to your own keys).`);
    const run = await runAll(cfg, { onProgress: values.quiet ? undefined : (m) => console.error(m) });
    const stamp = run.startedAt.replace(/[:.]/g, "-");
    write(values.out ?? `results/${stamp}.json`, JSON.stringify(run, null, 2));
    if (values.report) write(values.report, renderReport(run));
    if (values.csv) write(values.csv, toCsv(run));
    printSummary(run);
    if (run.suites.some((s) => s.succeeded === 0)) process.exitCode = 2;
    return;
  }

  const run = JSON.parse(readFileSync(file, "utf8")) as Run;
  if (cmd === "report") return write(values.out ?? file.replace(/\.json$/, "") + ".html", renderReport(run));
  if (cmd === "export") return write(values.out ?? file.replace(/\.json$/, "") + ".csv", toCsv(run));
  throw new ConfigError(`unknown command "${cmd}"\n\n${HELP}`);
}

main().catch((e) => {
  console.error(e instanceof ConfigError ? `Config error: ${e.message}` : e instanceof SyntaxError ? `That file is not valid JSON: ${e.message}` : e);
  process.exitCode = 1;
});
