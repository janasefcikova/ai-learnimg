import { NextResponse } from 'next/server'
import type { ZodType, ZodTypeDef } from 'zod'
import { logServerError } from '@/lib/security/logger'
import { uuidSchema } from '@/lib/utils/validation'

export function apiError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

/** Generic 500: details go to the server log only, never to the client. */
export function handleUnexpected(error: unknown) {
  logServerError('api', error)
  return apiError('INTERNAL_ERROR', 'Internal server error', 500)
}

type Failure = { ok: false; response: NextResponse }

export async function parseJson<T>(
  request: Request,
  schema: ZodType<T, ZodTypeDef, unknown>
): Promise<{ ok: true; data: T } | Failure> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    raw = {}
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Invalid request.'
    return { ok: false, response: apiError('VALIDATION_ERROR', message, 422) }
  }
  return { ok: true, data: parsed.data }
}

export function parseId(id: string): { ok: true; id: string } | Failure {
  const parsed = uuidSchema.safeParse(id)
  if (!parsed.success) {
    return { ok: false, response: apiError('VALIDATION_ERROR', 'Invalid identifier.', 422) }
  }
  return { ok: true, id: parsed.data }
}
