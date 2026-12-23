import { NextResponse } from 'next/server'
import { apiError, handleUnexpected, parseId, parseJson } from '@/lib/utils/api'
import { requireAuth } from '@/lib/security/authGuard'
import { canChat, getOrCreateChatSession, verifyContractOwnership } from '@/lib/security/chatSecurity'
import { chatBodySchema } from '@/lib/security/inputValidator'
import { sanitizeForLLM } from '@/lib/security/promptInjectionGuard'
import { enforceRateLimit } from '@/lib/security/rateLimiter'
import { getMaxChatHistory } from '@/lib/security/tokenLimiter'
import { CHAT_MESSAGE_COLUMNS } from '@/lib/contracts/queries'
import { classifyQuery } from '@/lib/ai/classify'
import { answerQuestion, type HistoryMessage } from '@/lib/ai/chat'
import { AiUnavailableError } from '@/lib/ai/openai'
import type { ChatMessage } from '@/types/api'

export const runtime = 'nodejs'
export const maxDuration = 60

type ChatContract = { id: string; contract_text: string; page_count: number; status: string }

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response

    const contract = await verifyContractOwnership(auth.supabase, id.id, auth.user.id)
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const { data, error } = await auth.supabase
      .from('chat_messages')
      .select(CHAT_MESSAGE_COLUMNS)
      .eq('contract_id', id.id)
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: true })
      .limit(500)
    if (error) throw new Error('Could not load chat history')
    return NextResponse.json({ messages: (data ?? []) as ChatMessage[] })
  } catch (error) {
    return handleUnexpected(error)
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireAuth()
    if (!auth.ok) return auth.response
    const id = parseId(params.id)
    if (!id.ok) return id.response
    const body = await parseJson(request, chatBodySchema)
    if (!body.ok) return body.response
    const { supabase, user } = auth

    // Contract ownership (explicit check on top of RLS), then the completed-only rule.
    const contract = await verifyContractOwnership<ChatContract>(supabase, id.id, user.id, 'id, contract_text, page_count, status')
    if (!contract) return apiError('NOT_FOUND', 'Contract not found.', 404)
    if (!canChat(contract.status)) return apiError('CONFLICT', 'Process this contract before chatting.', 409)

    // Prompt injection guard runs before any call to the model.
    const guarded = sanitizeForLLM(body.data.message)
    if (!guarded.safe) {
      return apiError('PROMPT_INJECTION', "That request can't be processed. Ask a question about the contract instead.", 400)
    }

    const limited = await enforceRateLimit(user.id, 'chat')
    if (limited) return limited

    // Session ownership: a session owned by anyone else is reported as not found.
    const session = await getOrCreateChatSession(supabase, id.id, user.id)
    if (!session) return apiError('NOT_FOUND', 'Contract not found.', 404)

    const { data: recent } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', session.id)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(getMaxChatHistory())
    const history = ((recent ?? []) as HistoryMessage[]).reverse()

    const { data: userMessage, error: userError } = await supabase
      .from('chat_messages')
      .insert({
        session_id: session.id,
        contract_id: id.id,
        user_id: user.id,
        role: 'user',
        content: guarded.text,
      })
      .select(CHAT_MESSAGE_COLUMNS)
      .single()
    if (userError || !userMessage) throw new Error('Could not save message')

    let answer: Awaited<ReturnType<typeof answerQuestion>>
    try {
      answer = await answerQuestion({
        contractId: id.id,
        userId: user.id,
        contractText: contract.contract_text,
        pageCount: contract.page_count,
        history,
        message: guarded.text,
        mode: classifyQuery(guarded.text),
      })
    } catch (error) {
      // Remove the orphaned question so a retry does not duplicate it.
      await supabase.from('chat_messages').delete().eq('id', userMessage.id)
      if (error instanceof AiUnavailableError) {
        return apiError('AI_UNAVAILABLE', 'The AI service is unavailable. Try again in a few minutes.', 502)
      }
      throw error
    }

    const { data: assistantMessage, error: assistantError } = await supabase
      .from('chat_messages')
      .insert({
        session_id: session.id,
        contract_id: id.id,
        user_id: user.id,
        role: 'assistant',
        content: answer.content,
        page_citation: answer.pageCitation,
      })
      .select(CHAT_MESSAGE_COLUMNS)
      .single()
    if (assistantError || !assistantMessage) throw new Error('Could not save answer')

    return NextResponse.json({
      user_message: userMessage as ChatMessage,
      assistant_message: assistantMessage as ChatMessage,
    })
  } catch (error) {
    return handleUnexpected(error)
  }
}
