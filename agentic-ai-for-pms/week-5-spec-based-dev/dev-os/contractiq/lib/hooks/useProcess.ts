'use client'

import { useCallback, useState } from 'react'
import { errorMessage, fetchJson, jsonInit } from '@/lib/utils/fetch-json'

export type ProcessPhase = 'idle' | 'analysing' | 'compiling' | 'done' | 'error'

export function useProcess(contractId: string | null) {
  const [phase, setPhase] = useState<ProcessPhase>('idle')
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (customTerms: string[]): Promise<boolean> => {
      if (!contractId) return false
      setError(null)
      setPhase('analysing')
      try {
        await fetchJson(`/api/contracts/${contractId}/process`, jsonInit('POST', { custom_terms: customTerms }))
        setPhase('compiling')
        setPhase('done')
        return true
      } catch (caught) {
        setError(errorMessage(caught))
        setPhase('error')
        return false
      }
    },
    [contractId]
  )

  return { phase, error, run }
}
