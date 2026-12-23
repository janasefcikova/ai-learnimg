import { NextResponse } from 'next/server'
import { handleUnexpected } from '@/lib/utils/api'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  try {
    const supabase = createClient()
    await supabase.auth.signOut()
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleUnexpected(error)
  }
}
