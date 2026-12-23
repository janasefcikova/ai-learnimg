import 'server-only'
import type { ChatRole } from '@/types/database'
import { buildChatSystemPrompt, NOT_FOUND_ANSWER, type ChatMode } from '@/lib/ai/prompts'
import { callWithRetry, getOpenAI, hashUserId, logUsage, MODEL } from '@/lib/ai/openai'
import { estimateTokens } from '@/lib/pdf/tokens'

const PROMPT_TOKEN_BUDGET = 100_000
const PREFIX = 'Based on the document'

export type HistoryMessage = { role: ChatRole; content: string }

/** Drops the oldest turns until contract text plus history fit the prompt budget. */
function trimHistory(history: HistoryMessage[], fixedTokens: number): HistoryMessage[] {
  const kept = [...history]
  let total = fixedTokens + kept.reduce((sum, message) => sum + estimateTokens(message.content), 0)
  while (kept.length > 0 && total > PROMPT_TOKEN_BUDGET) {
    const removed = kept.shift()!
    total -= estimateTokens(removed.content)
  }
  return kept
}

export function extractCitation(answer: string, pageCount: number): number | null {
  const match = answer.match(/\[Page (\d+)\]/i)
  if (!match) return null
  const page = Number(match[1])
  return page >= 1 && page <= pageCount ? page : null
}

export async function answerQuestion(input: {
  contractId: string
  userId: string
  contractText: string
  pageCount: number
  history: HistoryMessage[]
  message: string
  mode: ChatMode
}): Promise<{ content: string; pageCitation: number | null }> {
  const contractBlock = `CONTRACT TEXT:\n${input.contractText}`
  const history = trimHistory(input.history, estimateTokens(contractBlock) + estimateTokens(input.message))

  const completion = await callWithRetry(() =>
    getOpenAI().chat.completions.create({
      model: MODEL,
      temperature: 0.4,
      max_tokens: 1000,
      user: hashUserId(input.userId),
      messages: [
        { role: 'system', content: buildChatSystemPrompt(input.mode) },
        { role: 'system', content: contractBlock },
        ...history.map((message) => ({ role: message.role, content: message.content })),
        { role: 'user', content: input.message },
      ],
    })
  )
  logUsage('chat', input.contractId, completion.usage)

  let content = (completion.choices[0]?.message?.content ?? '').trim()
  if (!content) content = NOT_FOUND_ANSWER
  const isFallback = content.replace(/["']/g, '').toLowerCase().startsWith('i cannot find this in the document')
  if (!isFallback && !content.startsWith(PREFIX)) content = `${PREFIX}: ${content}`

  return { content, pageCitation: extractCitation(content, input.pageCount) }
}
