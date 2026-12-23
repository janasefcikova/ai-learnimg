import type { ContractType } from '@/types/database'
import { STANDARD_TERMS } from '@/lib/contracts/terms-catalog'

export const MAX_CUSTOM_TERMS = 5

const ALLOWED = /^[A-Za-z0-9 \-_/&(),.']+$/

export function normaliseTerm(term: string): string {
  return term.replace(/\s+/g, ' ').trim()
}

/** Returns an error message, or null when the term is acceptable. Shared by client and server. */
export function validateCustomTerm(term: string, existing: string[], contractType: ContractType): string | null {
  const value = normaliseTerm(term)
  if (value.length < 2) return 'Enter at least 2 characters.'
  if (value.length > 80) return 'Terms are limited to 80 characters.'
  if (!ALLOWED.test(value)) return "Use letters, numbers, spaces and - _ / & ( ) , . ' only."
  const lower = value.toLowerCase()
  if (STANDARD_TERMS[contractType].some((t) => t.toLowerCase() === lower)) {
    return 'That term is already included by default.'
  }
  if (existing.some((t) => t.toLowerCase() === lower)) return 'You already added that term.'
  if (existing.length >= MAX_CUSTOM_TERMS) return `You can add up to ${MAX_CUSTOM_TERMS} custom terms.`
  return null
}

/** Validates a full list; returns the normalised list or an error message. */
export function validateCustomTermList(
  terms: string[],
  contractType: ContractType
): { ok: true; terms: string[] } | { ok: false; message: string } {
  const accepted: string[] = []
  for (const raw of terms) {
    const error = validateCustomTerm(raw, accepted, contractType)
    if (error) return { ok: false, message: error }
    accepted.push(normaliseTerm(raw))
  }
  return { ok: true, terms: accepted }
}
