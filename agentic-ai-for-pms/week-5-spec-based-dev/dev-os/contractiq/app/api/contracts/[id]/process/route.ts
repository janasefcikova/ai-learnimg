import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId, parseJson } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { verifyContractOwnership } from '@/lib/security/chatSecurity'
import { processBodySchema } from '@/lib/security/inputValidator'
import { sanitizeForLLM } from '@/lib/security/promptInjectionGuard'
import { enforceRateLimit } from '@/lib/security/rateLimiter'
import { validateCustomTermList } from '@/lib/contracts/custom-terms'
import { KEY_TERM_COLUMNS } from '@/lib/contracts/queries'
import { extractKeyTerms, ExtractionFailedError } from '@/lib/ai/extract'
import { AiUnavailableError } from '@/lib/ai/openai'
import type { ContractStatus, ContractType } from '@/types/database'
import type { KeyTerm } from '@/types/api'

export const runtime = 'nodejs'
export const maxDuration = 60

const STALE_MS = 5 * 60 * 1000

type ProcessContract = {
  id: string
  contract_type: ContractType
  contract_text: string
  page_count: number
  status: ContractStatus
  updated_at: string
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response
    const body = await parseJson(request, processBodySchema)
    if (!body.ok) return body.response
    const { supabase, user } = auth

    const contract = await verifyContractOwnership<ProcessContract>(
      supabase,
      id.id,
      user.id,
      'id, contract_type, contract_text, page_count, status, updated_at'
    )
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const customTerms = validateCustomTermList(body.data.custom_terms, contract.contract_type)
    if (!customTerms.ok) return apiError('VALIDATION_ERROR', customTerms.message, 422)

    // Custom term names are placed in the extraction prompt, so they pass the injection guard too.
    for (const term of customTerms.terms) {
      if (!sanitizeForLLM(term).safe) {
        return apiError('PROMPT_INJECTION', "That custom term can't be processed. Use a short descriptive name instead.", 400)
      }
    }

    const isStale = contract.status === 'processing' && Date.now() - new Date(contract.updated_at).getTime() > STALE_MS
    if (contract.status === 'processing' && !isStale) {
      return apiError('CONFLICT', 'This contract is already being processed.', 409)
    }

    const limited = await enforceRateLimit(user.id, 'process')
    if (limited) return limited

    let claim = supabase.from('contracts').update({ status: 'processing', error_message: null }).eq('id', id.id).eq('user_id', user.id)
    if (!isStale) claim = claim.neq('status', 'processing')
    const { data: claimed } = await claim.select('id')
    if (!claimed || claimed.length === 0) {
      return apiError('CONFLICT', 'This contract is already being processed.', 409)
    }

    const markError = async (message: string) => {
      await supabase.from('contracts').update({ status: 'error', error_message: message }).eq('id', id.id).eq('user_id', user.id)
    }

    try {
      await supabase.from('custom_key_terms').delete().eq('contract_id', id.id)
      if (customTerms.terms.length > 0) {
        const { error: customError } = await supabase.from('custom_key_terms').insert(
          customTerms.terms.map((term_name) => ({ contract_id: id.id, user_id: user.id, term_name, is_manual: true }))
        )
        if (customError) throw new Error('Could not save custom terms')
      }

      const extracted = await extractKeyTerms({
        contractId: id.id,
        userId: user.id,
        contractType: contract.contract_type,
        contractText: contract.contract_text,
        pageCount: contract.page_count,
        customTerms: customTerms.terms,
      })

      await supabase.from('key_terms').delete().eq('contract_id', id.id)
      const { data: saved, error: saveError } = await supabase
        .from('key_terms')
        .insert(extracted.map((term) => ({ ...term, contract_id: id.id, user_id: user.id })))
        .select(KEY_TERM_COLUMNS)
      if (saveError) throw new Error('Could not save key terms')

      await supabase
        .from('contracts')
        .update({ status: 'completed', error_message: null, processed_at: new Date().toISOString() })
        .eq('id', id.id)
        .eq('user_id', user.id)

      const terms = ((saved ?? []) as KeyTerm[]).sort(
        (a, b) => Number(a.is_custom) - Number(b.is_custom) || a.term_name.localeCompare(b.term_name)
      )
      return NextResponse.json({ status: 'completed', terms })
    } catch (error) {
      if (error instanceof AiUnavailableError) {
        await markError('The AI service is unavailable. Try again in a few minutes.')
        return apiError('AI_UNAVAILABLE', 'The AI service is unavailable. Try again in a few minutes.', 502)
      }
      if (error instanceof ExtractionFailedError) {
        await markError("We couldn't read the AI response. Please try again.")
        return apiError('EXTRACTION_FAILED', "We couldn't read the AI response. Please try again.", 422)
      }
      await markError('Processing failed. Please try again.')
      throw error
    }
  } catch (error) {
    return handleUnexpected(error)
  }
}
