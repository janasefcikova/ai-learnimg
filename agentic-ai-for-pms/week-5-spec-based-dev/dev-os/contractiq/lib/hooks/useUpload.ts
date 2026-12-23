'use client'

import { useCallback, useState } from 'react'
import type { ContractType } from '@/types/database'
import type { UploadResponse } from '@/types/api'
import { errorMessage, fetchJson } from '@/lib/utils/fetch-json'

export type UploadPhase = 'idle' | 'uploading' | 'ready' | 'error'

const MAX_BYTES = 10 * 1024 * 1024

function clientCheck(file: File): string | null {
  const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!looksLikePdf) return 'Upload a PDF file.'
  if (file.size === 0) return 'That file is empty.'
  if (file.size > MAX_BYTES) return 'PDF must be 10 MB or smaller.'
  return null
}

export function useUpload(initial: UploadResponse | null) {
  const [contractType, setContractType] = useState<ContractType | ''>(initial?.contract_type ?? '')
  const [phase, setPhase] = useState<UploadPhase>(initial ? 'ready' : 'idle')
  const [contract, setContract] = useState<UploadResponse | null>(initial)
  const [error, setError] = useState<string | null>(null)

  const upload = useCallback(
    async (file: File) => {
      if (!contractType) {
        setError('Choose a contract type first.')
        return
      }
      const problem = clientCheck(file)
      if (problem) {
        setError(problem)
        setPhase('error')
        return
      }
      setError(null)
      setPhase('uploading')
      try {
        const form = new FormData()
        form.append('contract_type', contractType)
        form.append('file', file)
        const response = await fetchJson<UploadResponse>('/api/contracts', { method: 'POST', body: form })
        setContract(response)
        setPhase('ready')
      } catch (caught) {
        setError(errorMessage(caught))
        setPhase('error')
      }
    },
    [contractType]
  )

  const reset = useCallback(() => {
    setContract(null)
    setError(null)
    setPhase('idle')
  }, [])

  return { contractType, setContractType, phase, contract, error, upload, reset }
}
