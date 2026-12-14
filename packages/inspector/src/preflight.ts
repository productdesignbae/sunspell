// Checks a config before any provider request is sent, and explains failures
// in terms of what to do next. Nothing here calls a provider.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { llmAdapters, sttAdapters, ttsAdapters } from "./providers/index.ts";
import type { RunConfig, StageConfig, SuiteConfig } from "./types.ts";

const PLACEHOLDER = /PIN-EXACT|YOUR-|VOICE-UUID|VOICE-ID/;
const REGISTRY = { llm: llmAdapters, tts: ttsAdapters, stt: sttAdapters };

function stagesOf(s: SuiteConfig): { kind: "llm" | "tts" | "stt"; stage: StageConfig; where: string }[] {
  const out: { kind: "llm" | "tts" | "stt"; stage: StageConfig; where: string }[] = [];
  if (s.kind === "llm" || s.kind === "tts" || s.kind === "stt") out.push({ kind: s.kind, stage: s as StageConfig, where: s.id });
  for (const k of ["stt", "llm", "tts"] as const) if ((s.kind === "turn" || s.kind === "chain") && s[k]) out.push({ kind: k, stage: s[k]!, where: `${s.id}.${k}` });
  if (s.speech) out.push({ kind: "tts", stage: s.speech, where: `${s.id}.speech` });
  return out;
}

/** Problems that would make every request fail. Empty when the config is ready to run. */
export function preflight(cfg: RunConfig, env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  const missingKeys = new Map<string, string[]>();
  for (const s of cfg.suites) {
    for (const { kind, stage, where } of stagesOf(s)) {
      if (PLACEHOLDER.test(stage.model))
        problems.push(
          stage.provider === "openai-compatible"
            ? `${where}: "model" is still the placeholder "${stage.model}". Put the model name your local server serves, or delete this suite if you do not run that stage locally.`
            : `${where}: "model" is still the placeholder "${stage.model}". Replace it with an exact, dated model id from the provider's documentation, or delete this suite.`,
        );
      if (stage.voice && PLACEHOLDER.test(stage.voice)) problems.push(`${where}: "voice" is still the placeholder "${stage.voice}". Put a voice id from the provider's voice list.`);
      const adapter = REGISTRY[kind][stage.provider];
      const name = stage.apiKeyEnv ?? adapter?.envKey;
      if (name && !env[name]) missingKeys.set(name, [...(missingKeys.get(name) ?? []), where]);
    }
    if (s.audio && !existsSync(resolve(cfg.baseDir ?? ".", s.audio)))
      problems.push(`${s.id}: the audio file "${s.audio}" does not exist (paths are relative to the config file). Built-in clips are in packages/inspector/fixtures.`);
  }
  for (const [name, where] of missingKeys)
    problems.push(`${name} is not set (needed by ${where.join(", ")}). Put it in .env (copy .env.example), then run with: node --env-file=.env packages/inspector/src/cli.ts run ...`);
  return problems;
}

/** One line telling the user what to try for a failed suite. */
export function hintFor(error: { kind: string; status?: number; message: string } | undefined): string {
  if (!error) return "";
  if (error.kind === "http" && (error.status === 401 || error.status === 403)) return "The provider refused the key: check it is valid, has access to this model, and belongs to this provider.";
  if (error.kind === "http" && error.status === 404) return "Not found: the model id or base URL is probably wrong. Check the provider's current model list.";
  if (error.kind === "http" && error.status === 429) return "Rate limited: raise \"intervalMs\" (free tiers often need 2500 or more) or lower \"runs\".";
  if (error.kind === "http" && (error.status ?? 0) >= 500) return "The provider had an error. Try again later; errors are counted in the result, not hidden.";
  if (error.kind === "timeout") return "Too slow: raise \"timeoutMs\", or check your network and the base URL.";
  if (error.kind === "network") return "Could not connect: check the base URL, that a local server is running, and your network or proxy.";
  if (error.kind === "protocol") return "The response was not what the adapter expected: check the model supports streaming and the audio format.";
  return "";
}
