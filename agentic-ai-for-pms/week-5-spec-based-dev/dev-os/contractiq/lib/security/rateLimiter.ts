import 'server-only'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { RateLimitAction } from '@/types/database'

type Window = { limit: number; windowMs: number; label: string }

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Per-user sliding windows, stored in rate_limit_events. */
export const RATE_LIMITS: Record<RateLimitAction, Window> = {
  chat: { limit: 30, windowMs: MINUTE, label: 'minute' },
  process: { limit: 5, windowMs: HOUR, label: 'hour' },
  upload: { limit: 20, windowMs: DAY, label: 'day' },
}

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number }

/**
 * Sliding-window check. Uses the service-role client so users can never read or edit their
 * own counters. Records the event when the request is allowed.
 */
export async function checkRateLimit(userId: string, action: RateLimitAction): Promise<RateLimitResult> {
  const admin = createAdminClient()
  const { limit, windowMs } = RATE_LIMITS[action]
  const since = new Date(Date.now() - windowMs).toISOString()

  const { data, error } = await admin
    .from('rate_limit_events')
    .select('created_at')
    .eq('user_id', userId)
    .eq('action', action)
    .gte('created_at', since)
    .order('created_at', { ascending: true })
    .limit(limit)
  if (error) throw new Error('Rate limit lookup failed')

  if ((data?.length ?? 0) >= limit) {
    const oldest = new Date(data![0].created_at as string).getTime()
    return { ok: false, retryAfterSeconds: Math.max(Math.ceil((oldest + windowMs - Date.now()) / 1000), 1) }
  }

  const { error: insertError } = await admin.from('rate_limit_events').insert({ user_id: userId, action })
  if (insertError) throw new Error('Rate limit write failed')

  // Housekeeping: occasionally drop this user's events older than the longest window.
  if (Math.random() < 0.05) {
    await admin
      .from('rate_limit_events')
      .delete()
      .eq('user_id', userId)
      .lt('created_at', new Date(Date.now() - 2 * DAY).toISOString())
  }
  return { ok: true }
}

export function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  const minutes = Math.ceil(retryAfterSeconds / 60)
  const wait = retryAfterSeconds < 60 ? `${retryAfterSeconds} seconds` : `${minutes} minute${minutes === 1 ? '' : 's'}`
  return NextResponse.json(
    { error: { code: 'RATE_LIMITED', message: `You're doing that too quickly. Try again in ${wait}.` } },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  )
}

/** Returns a 429 response when the user is over the limit, otherwise null. */
export async function enforceRateLimit(userId: string, action: RateLimitAction): Promise<NextResponse | null> {
  const result = await checkRateLimit(userId, action)
  return result.ok ? null : rateLimitedResponse(result.retryAfterSeconds)
}

// Login happens before a user id exists, so it cannot use the per-user table. This is a
// best-effort, per-instance limiter keyed by client IP; Supabase Auth applies its own limits too.
const AUTH_LIMIT = 10
const attempts = new Map<string, number[]>()

export function checkAuthRateLimit(request: Request): RateLimitResult {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const key = forwarded || request.headers.get('x-real-ip') || 'unknown'
  const now = Date.now()
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < MINUTE)

  if (recent.length >= AUTH_LIMIT) {
    attempts.set(key, recent)
    return { ok: false, retryAfterSeconds: Math.max(Math.ceil((recent[0] + MINUTE - now) / 1000), 1) }
  }
  recent.push(now)
  attempts.set(key, recent)

  if (attempts.size > 5000) {
    for (const [ip, times] of attempts) {
      if (times.every((time) => now - time >= MINUTE)) attempts.delete(ip)
    }
  }
  return { ok: true }
}
