import 'server-only'
import { z } from 'zod'
import type { ContractType } from '@/types/database'
import { STANDARD_TERMS } from '@/lib/contracts/terms-catalog'
import { buildExtractionMessages, JSON_REPAIR_MESSAGE } from '@/lib/ai/prompts'
import { callWithRetry, getOpenAI, hashUserId, logUsage, MODEL } from '@/lib/ai/openai'

export class ExtractionFailedError extends Error {
  constructor() {
    super('The AI response could not be parsed.')
    this.name = 'ExtractionFailedError'
  }
}

const responseSchema = z.object({
  terms: z.array(
    z.object({
      term_name: z.string(),
      value: z.string(),
      page_number: z.number().nullable().optional(),
      confidence_score: z.number(),
      source_sentence: z.string().nullable().optional(),
    })
  ),
})

export type ExtractedTerm = {
  term_name: string
  value: string
  page_number: number | null
  confidence_score: number
  source_sentence: string | null
  is_custom: boolean
}

const NOT_FOUND_VALUE = 'Not found in document'
const UNVERIFIED_CONFIDENCE_CAP = 40

const normalise = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim()

function shapeTerms(
  parsed: z.infer<typeof responseSchema>,
  requested: { name: string; custom: boolean }[],
  contractText: string,
  pageCount: number
): ExtractedTerm[] {
  const haystack = normalise(contractText)
  const byName = new Map(parsed.terms.map((term) => [normalise(term.term_name), term]))

  return requested.map(({ name, custom }) => {
    const found = byName.get(normalise(name))
    if (!found) {
      return { term_name: name, value: NOT_FOUND_VALUE, page_number: null, confidence_score: 0, source_sentence: null, is_custom: custom }
    }

    const value = found.value.trim().slice(0, 2000) || NOT_FOUND_VALUE
    const isNotFound = value === NOT_FOUND_VALUE
    const sentence = (found.source_sentence ?? '').trim()
    let confidence = Math.round(Math.min(Math.max(found.confidence_score, 0), 1) * 10000) / 100

    const supported = sentence.length > 0 && haystack.includes(normalise(sentence))
    if (!isNotFound && !supported) confidence = Math.min(confidence, UNVERIFIED_CONFIDENCE_CAP)

    const page = found.page_number
    const validPage = typeof page === 'number' && Number.isInteger(page) && page >= 1 && page <= pageCount ? page : null

    return {
      term_name: name,
      value,
      page_number: isNotFound ? null : validPage,
      confidence_score: isNotFound ? 0 : confidence,
      source_sentence: sentence || null,
      is_custom: custom,
    }
  })
}

export async function extractKeyTerms(input: {
  contractId: string
  userId: string
  contractType: ContractType
  contractText: string
  pageCount: number
  customTerms: string[]
}): Promise<ExtractedTerm[]> {
  const requested = [
    ...STANDARD_TERMS[input.contractType].map((name) => ({ name, custom: false })),
    ...input.customTerms.map((name) => ({ name, custom: true })),
  ]

  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = buildExtractionMessages({
    contractType: input.contractType,
    contractText: input.contractText,
    terms: requested.map((term) => term.name),
  })

  const openai = getOpenAI()
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const completion = await callWithRetry(() =>
      openai.chat.completions.create({
        model: MODEL,
        temperature: 0.1,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
        user: hashUserId(input.userId),
        messages,
      })
    )
    logUsage('extract', input.contractId, completion.usage)

    const content = completion.choices[0]?.message?.content ?? ''
    try {
      const parsed = responseSchema.parse(JSON.parse(content))
      return shapeTerms(parsed, requested, input.contractText, input.pageCount)
    } catch {
      messages.push({ role: 'assistant', content }, { role: 'user', content: JSON_REPAIR_MESSAGE })
    }
  }
  throw new ExtractionFailedError()
}
