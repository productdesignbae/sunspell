import tls from "node:tls";
import { performance } from "node:perf_hooks";
import type { NetworkProbe } from "./types.ts";

/**
 * Times a fresh TCP + TLS handshake to a host. This is a network baseline for
 * the route between the measurement client and the provider's edge: it is not
 * subtracted from any metric, it is reported next to them so readers can judge
 * how much of a number is distance rather than processing.
 */
function connectOnce(host: string, port: number, timeoutMs: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const socket = tls.connect({ host, port, servername: host, timeout: timeoutMs }, () => {
      const ms = performance.now() - t0;
      socket.destroy();
      resolve(ms);
    });
    socket.on("timeout", () => socket.destroy(new Error("connect timeout")));
    socket.on("error", reject);
  });
}

export async function probeHost(baseUrl: string, attempts = 3, timeoutMs = 5000): Promise<NetworkProbe> {
  const url = new URL(baseUrl);
  const probe: NetworkProbe = { host: url.host, connectMs: [], medianMs: null };
  if (url.protocol !== "https:") {
    probe.error = "not probed (non-HTTPS endpoint)";
    return probe;
  }
  if (process.env["HTTPS_PROXY"] || process.env["https_proxy"]) {
    probe.error = "connection time not measured separately: this machine reaches the provider through a proxy, so a direct handshake would not reflect the real path";
    return probe;
  }
  for (let i = 0; i < attempts; i++) {
    try {
      probe.connectMs.push(Math.round((await connectOnce(url.hostname, Number(url.port) || 443, timeoutMs)) * 100) / 100);
    } catch (e) {
      probe.error = e instanceof Error ? e.message : String(e);
    }
  }
  if (probe.connectMs.length) {
    const s = [...probe.connectMs].sort((a, b) => a - b);
    probe.medianMs = s[Math.floor(s.length / 2)]!;
  }
  return probe;
}
