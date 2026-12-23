import { NextResponse } from 'next/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export type AuthResult = { ok: true; supabase: SupabaseClient; user: User } | { ok: false; response: NextResponse }

/**
 * Verifies the Supabase session with auth.getUser() (which validates the token with the
 * auth server, unlike getSession()). Call it first in every API handler except login/signup.
 */
export async function requireAuth(): Promise<AuthResult> {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } }, { status: 401 }),
    }
  }
  return { ok: true, supabase, user }
}
