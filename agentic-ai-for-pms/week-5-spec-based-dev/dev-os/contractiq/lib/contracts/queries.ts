import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChatMessage, ContractDetail, ContractMeta, FeedbackState, KeyTerm } from '@/types/api'

export const CONTRACT_COLUMNS =
  'id, name, contract_type, file_path, file_size_bytes, page_count, status, error_message, processed_at, created_at, updated_at'

export const KEY_TERM_COLUMNS =
  'id, contract_id, term_name, value, page_number, confidence_score, source_sentence, is_custom, is_edited, original_value, created_at, updated_at'

export const CHAT_MESSAGE_COLUMNS = 'id, role, content, page_citation, created_at'

const SIGNED_URL_SECONDS = 3600

/**
 * Loads everything the results page needs. The raw contract text is only returned
 * when the PDF viewer is unavailable (no stored file or signed URL failure) or when forced.
 * Returns null when the contract does not exist or belongs to another user (RLS).
 */
export async function getContractWithTerms(
  supabase: SupabaseClient,
  id: string,
  options: { forceText?: boolean } = {}
): Promise<ContractDetail | null> {
  const { data: contractData } = await supabase.from('contracts').select(CONTRACT_COLUMNS).eq('id', id).maybeSingle()
  if (!contractData) return null
  const { file_path: filePath, ...contract } = contractData as ContractMeta & { file_path: string | null }

  const [termsResult, customResult, feedbackResult, messagesResult] = await Promise.all([
    supabase
      .from('key_terms')
      .select(KEY_TERM_COLUMNS)
      .eq('contract_id', id)
      .order('is_custom', { ascending: true })
      .order('term_name', { ascending: true }),
    supabase.from('custom_key_terms').select('term_name').eq('contract_id', id).order('created_at', { ascending: true }),
    supabase.from('user_feedback').select('rating, comment').eq('contract_id', id).maybeSingle(),
    supabase
      .from('chat_messages')
      .select(CHAT_MESSAGE_COLUMNS)
      .eq('contract_id', id)
      .order('created_at', { ascending: true })
      .limit(500),
  ])

  let signedUrl: string | null = null
  if (filePath) {
    const { data: signed } = await supabase.storage.from('contracts').createSignedUrl(filePath, SIGNED_URL_SECONDS)
    signedUrl = signed?.signedUrl ?? null
  }

  let contractText: string | null = null
  if (!signedUrl || options.forceText) {
    const { data: textRow } = await supabase.from('contracts').select('contract_text').eq('id', id).maybeSingle()
    contractText = (textRow?.contract_text as string | undefined) ?? null
  }

  if (contract.status !== 'processing') {
    await supabase.from('contracts').update({ last_accessed_at: new Date().toISOString() }).eq('id', id)
  }

  return {
    contract,
    terms: (termsResult.data ?? []) as KeyTerm[],
    customTerms: ((customResult.data ?? []) as { term_name: string }[]).map((row) => row.term_name),
    signedUrl,
    contractText,
    feedback: (feedbackResult.data ?? null) as FeedbackState | null,
    messages: (messagesResult.data ?? []) as ChatMessage[],
  }
}
