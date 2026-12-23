import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { verifyContractOwnership } from '@/lib/security/chatSecurity'
import { KEY_TERM_COLUMNS } from '@/lib/contracts/queries'
import type { KeyTerm } from '@/types/api'

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response

    const contract = await verifyContractOwnership(auth.supabase, id.id, auth.user.id)
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const { data, error } = await auth.supabase
      .from('key_terms')
      .select(KEY_TERM_COLUMNS)
      .eq('contract_id', id.id)
      .order('is_custom', { ascending: true })
      .order('term_name', { ascending: true })
    if (error) throw new Error('Could not load key terms')
    return NextResponse.json({ terms: (data ?? []) as KeyTerm[] })
  } catch (error) {
    return handleUnexpected(error)
  }
}
