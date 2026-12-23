// Central, configurable usage limits. Values are intentionally strict where the product
// specs (docs/specs) are stricter than the security baseline.

/** Matches the 10 MB limit of the private `contracts` storage bucket. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024
/** Product limit (PRD FR-02); stricter than the 200-page security ceiling. */
export const MAX_PAGES = 20
/** A scanned/image PDF yields almost no text. */
export const MIN_WORDS = 100
/** Context budget for the model (about 15,000 tokens per contract). */
export const MAX_CONTRACT_TOKENS = 15_000
/** Hard ceiling for a single chat message. */
export const MAX_MESSAGE_CHARS = 2000
/** Maximum number of custom key terms per contract. */
export const MAX_CUSTOM_TERMS_PER_CONTRACT = 5

const DEFAULT_CHAT_HISTORY = 200
const CHAT_HISTORY_CEILING = 200

/** Number of prior chat messages sent to the model, from MAX_CHAT_HISTORY (never above the ceiling). */
export function getMaxChatHistory(): number {
  const parsed = Number.parseInt(process.env.MAX_CHAT_HISTORY ?? '', 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_CHAT_HISTORY
  return Math.min(parsed, CHAT_HISTORY_CEILING)
}

export type LimitCheck = { ok: true } | { ok: false; code: string; message: string; status: number }

export function validateFileSize(bytes: number): LimitCheck {
  if (bytes <= 0) return { ok: false, code: 'INVALID_FILE', message: 'That file is empty.', status: 422 }
  if (bytes > MAX_FILE_BYTES) return { ok: false, code: 'FILE_TOO_LARGE', message: 'PDF must be 10 MB or smaller.', status: 413 }
  return { ok: true }
}

export function validatePageCount(pages: number): LimitCheck {
  if (pages > MAX_PAGES) return { ok: false, code: 'TOO_MANY_PAGES', message: `PDFs are limited to ${MAX_PAGES} pages.`, status: 422 }
  return { ok: true }
}

export function validateMessageLength(message: string): LimitCheck {
  if (message.length > MAX_MESSAGE_CHARS) {
    return { ok: false, code: 'VALIDATION_ERROR', message: `Questions are limited to ${MAX_MESSAGE_CHARS} characters.`, status: 422 }
  }
  return { ok: true }
}
