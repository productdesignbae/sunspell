import { httpErrorMessage } from "./errors.ts";
import type { ErrorKind } from "./types.ts";

export class ProviderError extends Error {
  kind: ErrorKind;
  status?: number;
  constructor(kind: ErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
    this.status = status;
  }
}

/** Classify anything thrown during a request into a ProviderError. */
export function toProviderError(err: unknown, timedOut: boolean): ProviderError {
  if (err instanceof ProviderError) return err;
  if (timedOut) return new ProviderError("timeout", "request exceeded the configured timeout");
  const msg = err instanceof Error ? err.message : String(err);
  return new ProviderError("network", msg.slice(0, 300));
}

/**
 * POST and return the streaming response body.
 * Request headers are never echoed into errors, so keys cannot leak into results.
 */
export async function postStream(
  url: string,
  init: { headers: Record<string, string>; body: unknown; signal: AbortSignal },
): Promise<ReadableStream<Uint8Array>> {
  const res = await postRaw(url, {
    headers: { "content-type": "application/json", ...init.headers },
    body: JSON.stringify(init.body),
    signal: init.signal,
  });
  if (!res.body) throw new ProviderError("protocol", "response had no body");
  return res.body;
}

/** POST any body (JSON text, raw bytes, multipart form) and return the checked response. */
export async function postRaw(
  url: string,
  init: { headers: Record<string, string>; body: string | Uint8Array<ArrayBuffer> | FormData; signal: AbortSignal },
): Promise<Response> {
  const res = await fetch(url, { method: "POST", headers: init.headers, body: init.body, signal: init.signal });
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.text()).slice(0, 2000);
    } catch {
      /* body unavailable */
    }
    throw new ProviderError("http", httpErrorMessage(res.status, detail), res.status);
  }
  return res;
}

/** Read a checked response as JSON, classifying a bad body as a protocol error. */
export async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new ProviderError("protocol", `response was not JSON: ${text.slice(0, 120)}`);
  }
}

export interface SseEvent {
  event?: string;
  data: string;
}

/** Minimal Server-Sent Events parser (handles events split across chunks). */
export async function* sseEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const decoder = new TextDecoder();
  let buf = "";
  const parse = (block: string): SseEvent | null => {
    let event: string | undefined;
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      const i = line.indexOf(":");
      const field = i === -1 ? line : line.slice(0, i);
      const value = i === -1 ? "" : line.slice(i + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    return data.length ? { event, data: data.join("\n") } : null;
  };
  for await (const chunk of stream) {
    buf += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, "\n");
    let sep: number;
    while ((sep = buf.indexOf("\n\n")) !== -1) {
      const ev = parse(buf.slice(0, sep));
      buf = buf.slice(sep + 2);
      if (ev) yield ev;
    }
  }
  const tail = parse(buf.trim());
  if (tail) yield tail;
}
