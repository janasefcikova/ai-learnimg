import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseJson } from '@/lib/utils/api'
import { loginSchema } from '@/lib/security/inputValidator'
import { checkAuthRateLimit, rateLimitedResponse } from '@/lib/security/rateLimiter'
import { createClient } from '@/lib/supabase/server'

// Login is the one public endpoint besides signup, so it has no requireAuth() guard.
export async function POST(request: Request) {
  try {
    const limit = checkAuthRateLimit(request)
    if (!limit.ok) return rateLimitedResponse(limit.retryAfterSeconds)

    const body = await parseJson(request, loginSchema)
    if (!body.ok) return body.response

    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: body.data.email,
      password: body.data.password,
    })

    if (error || !data.user) {
      if (error?.status === 429) {
        return apiError('RATE_LIMITED', 'Too many attempts. Please wait a moment and try again.', 429)
      }
      // Same message for unknown email and wrong password: no account enumeration.
      return apiError('INVALID_CREDENTIALS', 'Incorrect email or password.', 401)
    }

    return NextResponse.json({ user: { id: data.user.id, email: data.user.email } })
  } catch (error) {
    return handleUnexpected(error)
  }
}
