import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId, parseJson } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { termPatchSchema } from '@/lib/utils/validation'
import { KEY_TERM_COLUMNS } from '@/lib/contracts/queries'
import type { KeyTerm } from '@/types/api'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response
    const body = await parseJson(request, termPatchSchema)
    if (!body.ok) return body.response
    const { supabase, user } = auth

    const { data: term } = await supabase
      .from('key_terms')
      .select('id, value, original_value')
      .eq('id', id.id)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!term) return apiError('NOT_FOUND', 'Key term not found.', 404)

    const current = (await supabase.from('key_terms').select(KEY_TERM_COLUMNS).eq('id', id.id).single()).data as KeyTerm
    if (term.value === body.data.value) return NextResponse.json({ term: current })

    const { data: updated, error } = await supabase
      .from('key_terms')
      .update({
        value: body.data.value,
        is_edited: true,
        // The original AI value is preserved on the first edit only.
        original_value: term.original_value ?? term.value,
      })
      .eq('id', id.id)
      .eq('user_id', user.id)
      .select(KEY_TERM_COLUMNS)
      .single()
    if (error || !updated) throw new Error('Could not save key term')
    return NextResponse.json({ term: updated as KeyTerm })
  } catch (error) {
    return handleUnexpected(error)
  }
}
