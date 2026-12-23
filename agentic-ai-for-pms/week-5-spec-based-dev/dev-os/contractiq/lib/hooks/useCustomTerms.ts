'use client'

import { useCallback, useState } from 'react'
import type { ContractType } from '@/types/database'
import { MAX_CUSTOM_TERMS, normaliseTerm, validateCustomTerm } from '@/lib/contracts/custom-terms'

export function useCustomTerms(contractType: ContractType) {
  const [terms, setTerms] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const add = useCallback(() => {
    const value = normaliseTerm(draft)
    const problem = validateCustomTerm(value, terms, contractType)
    if (problem) {
      setError(problem)
      return
    }
    setTerms((current) => [...current, value])
    setDraft('')
    setError(null)
  }, [draft, terms, contractType])

  const remove = useCallback((term: string) => {
    setTerms((current) => current.filter((item) => item !== term))
    setError(null)
  }, [])

  const cancel = useCallback(() => {
    setAdding(false)
    setDraft('')
    setError(null)
  }, [])

  return {
    terms,
    draft,
    setDraft,
    adding,
    setAdding,
    error,
    add,
    remove,
    cancel,
    canAdd: terms.length < MAX_CUSTOM_TERMS,
  }
}

export type CustomTermsState = ReturnType<typeof useCustomTerms>
