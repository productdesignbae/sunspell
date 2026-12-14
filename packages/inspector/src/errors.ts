// Provider error text, made safe and readable for run files and reports.
// Provider error bodies can carry account identifiers (organisation, project,
// request ids) and long upsell text. We keep the HTTP status, the provider's
// own message trimmed, with identifiers redacted, after a plain explanation.

const PLAIN: Record<number, string> = {
  400: "The provider rejected the request (HTTP 400)",
  401: "The key was missing or wrong (HTTP 401)",
  403: "The key is not allowed to use this model (HTTP 403)",
  404: "The model or endpoint was not found (HTTP 404)",
  408: "The provider timed out (HTTP 408)",
  413: "The request was too large (HTTP 413)",
  429: "Rate limited by the provider (HTTP 429): too many requests for the account's plan",
};

/** Remove account and request identifiers from provider text. */
export function redactIds(text: string): string {
  return text
    .replace(/\b(org|proj|project|req|user|acct|sess|key)[-_][A-Za-z0-9]{6,}\b/gi, "$1_…")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "…")
    .replace(/\b(sk|gsk|pk)[-_][A-Za-z0-9_-]{8,}/g, "$1_…")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "…@…")
    .replace(/in organization `[^`]*`/gi, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The provider's own message from a JSON error body, if there is one. */
function messageOf(body: string): string {
  try {
    const j = JSON.parse(body);
    const m = j?.error?.message ?? j?.err_msg ?? j?.message ?? j?.detail ?? j?.error;
    if (typeof m === "string") return m;
  } catch {
    /* not JSON */
  }
  return body;
}

/** One readable, identifier-free line for an HTTP error. */
export function httpErrorMessage(status: number, body: string): string {
  const own = redactIds(messageOf(body)).replace(/(Need more tokens\?|Upgrade to|Please try again in \S+)[^.]*\.?/gi, "").trim();
  const plain = PLAIN[status] ?? (status >= 500 ? `The provider had a server error (HTTP ${status})` : `HTTP ${status}`);
  const short = own.length > 140 ? own.slice(0, 137) + "…" : own;
  return short ? `${plain}. Provider said: ${short}` : plain;
}

/** For messages already saved in older run files: same treatment, recognising "HTTP 429 {...}". */
export function readableError(message: string): string {
  const m = /^HTTP (\d{3})\s*([\s\S]*)$/.exec(message);
  return m ? httpErrorMessage(Number(m[1]), m[2] ?? "") : redactIds(message);
}
