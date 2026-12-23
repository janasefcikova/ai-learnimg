import type { ApiError } from '@/types/index'

export class ApiClientError extends Error {
  code: string
  status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
  }
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback
}

type Options = { redirectOn401?: boolean }

/** Fetches JSON from our API; throws ApiClientError carrying the { code, message } envelope. */
export async function fetchJson<T>(url: string, init?: RequestInit, options: Options = {}): Promise<T> {
  const { redirectOn401 = true } = options
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiClientError('NETWORK_ERROR', 'Network error. Check your connection and try again.', 0)
  }

  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  if (response.status === 401 && redirectOn401 && typeof window !== 'undefined') {
    window.location.assign('/login')
  }

  if (!response.ok) {
    const envelope = (body as ApiError | null)?.error
    throw new ApiClientError(
      envelope?.code ?? 'INTERNAL_ERROR',
      envelope?.message ?? 'Something went wrong. Please try again.',
      response.status
    )
  }
  return body as T
}

export function jsonInit(method: string, payload?: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  }
}
