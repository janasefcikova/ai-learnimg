import 'server-only'
import { createHash } from 'crypto'
import OpenAI from 'openai'
import { logServerError } from '@/lib/security/logger'

export const MODEL = 'gpt-4o'

let client: OpenAI | null = null

export function getOpenAI(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured')
  client ??= new OpenAI({ apiKey, timeout: 25_000, maxRetries: 0 })
  return client
}

export class AiUnavailableError extends Error {
  constructor(message = 'The AI service is unavailable.') {
    super(message)
    this.name = 'AiUnavailableError'
  }
}

function isRetryable(error: unknown): boolean {
  if (error instanceof OpenAI.APIConnectionError) return true
  if (error instanceof OpenAI.APIError) return error.status === 429 || (error.status ?? 0) >= 500
  return false
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** 3 attempts with exponential backoff (1 s, 2 s) on rate limits, 5xx and network/timeouts. */
export async function callWithRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      if (!isRetryable(error) || attempt === 2) break
      await sleep(1000 * 2 ** attempt)
    }
  }
  const detail = lastError instanceof OpenAI.APIError ? `status=${lastError.status} code=${lastError.code}` : undefined
  logServerError('ai', lastError, detail)
  throw new AiUnavailableError()
}

/** OpenAI `user` parameter: a stable hash, never the raw user id. */
export function hashUserId(userId: string): string {
  return createHash('sha256').update(userId).digest('hex').slice(0, 32)
}

export function logUsage(kind: 'extract' | 'chat', contractId: string, usage?: { prompt_tokens: number; completion_tokens: number }) {
  if (!usage) return
  console.info(`[ai] ${kind} contract=${contractId} prompt_tokens=${usage.prompt_tokens} completion_tokens=${usage.completion_tokens}`)
}
