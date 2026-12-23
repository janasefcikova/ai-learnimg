import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

/** Returns the contract row only if it belongs to the user (explicit check on top of RLS). */
export async function verifyContractOwnership<T = { id: string }>(
  supabase: SupabaseClient,
  contractId: string,
  userId: string,
  columns = 'id'
): Promise<T | null> {
  const { data } = await supabase.from('contracts').select(columns).eq('id', contractId).eq('user_id', userId).maybeSingle()
  return (data as T | null) ?? null
}

/**
 * Returns the chat session for a contract only if it belongs to the user.
 * A session that exists but is owned by someone else is treated as not found.
 */
export async function verifySessionOwnership(
  supabase: SupabaseClient,
  contractId: string,
  userId: string
): Promise<{ id: string } | null> {
  const { data } = await supabase.from('chat_sessions').select('id, user_id').eq('contract_id', contractId).maybeSingle()
  if (!data || data.user_id !== userId) return null
  return { id: data.id as string }
}

/** Gets the verified session, creating it on the first message. Null means access denied. */
export async function getOrCreateChatSession(
  supabase: SupabaseClient,
  contractId: string,
  userId: string
): Promise<{ id: string } | null> {
  const { data: existing } = await supabase.from('chat_sessions').select('id, user_id').eq('contract_id', contractId).maybeSingle()
  if (existing) return existing.user_id === userId ? { id: existing.id as string } : null

  await supabase
    .from('chat_sessions')
    .upsert({ contract_id: contractId, user_id: userId }, { onConflict: 'contract_id', ignoreDuplicates: true })
  return verifySessionOwnership(supabase, contractId, userId)
}

/** Chat is only allowed on contracts whose extraction has completed. */
export function canChat(status: string): boolean {
  return status === 'completed'
}
