import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { verifyContractOwnership } from '@/lib/security/chatSecurity'
import { logServerError } from '@/lib/security/logger'
import { includeQuerySchema } from '@/lib/utils/validation'
import { getContractWithTerms } from '@/lib/contracts/queries'

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response

    const query = includeQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return apiError('VALIDATION_ERROR', 'Invalid query.', 422)

    const detail = await getContractWithTerms(auth.supabase, id.id, { forceText: query.data.include === 'text' })
    if (!detail) return apiError('NOT_FOUND', 'Contract not found.', 404)
    return NextResponse.json(detail)
  } catch (error) {
    return handleUnexpected(error)
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response
    const { supabase, user } = auth

    const contract = await verifyContractOwnership<{ id: string; file_path: string | null }>(supabase, id.id, user.id, 'id, file_path')
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    if (contract.file_path) {
      const { error: removeError } = await supabase.storage.from('contracts').remove([contract.file_path])
      if (removeError) logServerError('delete', removeError, 'storage removal failed')
    }

    const { error } = await supabase.from('contracts').delete().eq('id', id.id).eq('user_id', user.id)
    if (error) throw new Error('Could not delete contract')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleUnexpected(error)
  }
}
