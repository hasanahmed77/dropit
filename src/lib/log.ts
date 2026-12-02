/**
 * Q-03: structured server logs. One JSON object per line, so Vercel's log search (and anything
 * that ingests JSON) can filter by level and event:
 *
 *   {"level":"error","event":"report_failed","time":"…","folderId":"…","error":{"name":…}}
 *
 * Anything that looks like a secret is redacted before it is written: PINs, passwords, tokens,
 * keys, cookies, signatures. A log line should never be the thing that leaks a PIN.
 */

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

// Whole names (pin, sig, key) and secret-looking endings (pinHmac, access_token, apiKey), but not
// harmless counts like pinAttempts.
const SECRET_KEY =
  /^(pin|sig|key)$|(pass(word)?|secret|token|key|cookie|authorization|signature|hmac)$/i;
const MAX_DEPTH = 4;

/** Copies `value` with secret-looking keys replaced, so log lines are safe to keep. */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[…]";
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out: Fields = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SECRET_KEY.test(k) ? "[redacted]" : redact(v, depth + 1);
  }
  return out;
}

/** A path without its query string: signed links carry their signature there. */
export function safePath(path: string): string {
  const q = path.indexOf("?");
  return q < 0 ? path : path.slice(0, q);
}

export function serializeError(error: unknown) {
  if (error instanceof Error) {
    const digest = "digest" in error ? String((error as { digest: unknown }).digest) : undefined;
    return { name: error.name, message: error.message, digest, stack: error.stack };
  }
  return { message: String(error) };
}

export function formatLine(level: Level, event: string, fields: Fields = {}, now = new Date()) {
  return JSON.stringify({ level, event, time: now.toISOString(), ...(redact(fields) as Fields) });
}

function write(level: Level, event: string, fields?: Fields) {
  const line = formatLine(level, event, fields);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  info: (event: string, fields?: Fields) => write("info", event, fields),
  warn: (event: string, fields?: Fields) => write("warn", event, fields),
  error: (event: string, error: unknown, fields?: Fields) =>
    write("error", event, { ...fields, error: serializeError(error) }),
};
