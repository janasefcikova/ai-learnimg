import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseJson } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { verifyContractOwnership } from '@/lib/security/chatSecurity'
import { feedbackSchema } from '@/lib/utils/validation'

export async function POST(request: Request) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const body = await parseJson(request, feedbackSchema)
    if (!body.ok) return body.response
    const { supabase, user } = auth

    const contract = await verifyContractOwnership(supabase, body.data.contract_id, user.id)
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const { error } = await supabase.from('user_feedback').upsert(
      {
        user_id: user.id,
        contract_id: body.data.contract_id,
        rating: body.data.rating,
        comment: body.data.comment ? body.data.comment : null,
      },
      { onConflict: 'user_id,contract_id' }
    )
    if (error) throw new Error('Could not save feedback')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleUnexpected(error)
  }
}
