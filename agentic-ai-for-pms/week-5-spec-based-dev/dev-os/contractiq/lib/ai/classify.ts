import type { ChatMode } from '@/lib/ai/prompts'

const HISTORY_PATTERNS = [
  /\bearlier\b/i,
  /\byou said\b/i,
  /\byou mentioned\b/i,
  /\bprevious(ly)?\b/i,
  /\bbefore\b/i,
  /\blast (answer|question|message)\b/i,
  /\bour (conversation|chat)\b/i,
  /\bwhat did (i|you)\b/i,
]

const CONTRACT_PATTERNS = [/\bcontract\b/i, /\bagreement\b/i, /\bclause\b/i, /\bsection\b/i, /\bdocument\b/i, /\bpage\b/i]

/** Heuristic query classification; adjusts the system prompt without an extra API call. */
export function classifyQuery(message: string): ChatMode {
  const mentionsHistory = HISTORY_PATTERNS.some((pattern) => pattern.test(message))
  if (!mentionsHistory) return 'contract'
  const mentionsContract = CONTRACT_PATTERNS.some((pattern) => pattern.test(message))
  return mentionsContract ? 'both' : 'history'
}
