import 'server-only'

const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9_\-*.]{6,}/g, // OpenAI-style keys, including masked fragments echoed in API errors
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, // JWTs (Supabase keys, access tokens)
  /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
]

/** Removes anything that looks like a key or token before it reaches a log line. */
export function redact(text: string): string {
  return SECRET_PATTERNS.reduce((value, pattern) => value.replace(pattern, '[redacted]'), text)
}

/** Logs a server-side failure for operators. Never logs request bodies, contract text or secrets. */
export function logServerError(scope: string, error: unknown, extra?: string): void {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[${scope}]${extra ? ` ${extra}` : ''}`, redact(message).slice(0, 500))
}
