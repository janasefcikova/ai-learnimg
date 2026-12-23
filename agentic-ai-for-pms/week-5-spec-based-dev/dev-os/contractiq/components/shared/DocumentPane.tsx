'use client'

import { useCallback, useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import { PdfViewer } from '@/components/shared/PdfViewer'
import { TextViewer } from '@/components/shared/TextViewer'
import { Spinner } from '@/components/ui/Spinner'
import { errorMessage, fetchJson } from '@/lib/utils/fetch-json'
import type { PageTarget } from '@/lib/hooks/useTargetPage'
import type { ContractDetail } from '@/types/api'

export function DocumentPane({
  contractId,
  signedUrl,
  contractText,
  target,
}: {
  contractId: string
  signedUrl: string | null
  contractText: string | null
  target: PageTarget | null
}) {
  const [pdfFailed, setPdfFailed] = useState(false)
  const [text, setText] = useState<string | null>(contractText)
  const [textError, setTextError] = useState<string | null>(null)

  const handlePdfError = useCallback(() => setPdfFailed(true), [])
  const showText = !signedUrl || pdfFailed

  useEffect(() => {
    if (!showText || text) return
    let cancelled = false
    fetchJson<ContractDetail>(`/api/contracts/${contractId}?include=text`)
      .then((detail) => {
        if (!cancelled) setText(detail.contractText)
      })
      .catch((caught) => {
        if (!cancelled) setTextError(errorMessage(caught, 'Could not load the contract text.'))
      })
    return () => {
      cancelled = true
    }
  }, [showText, text, contractId])

  if (!showText && signedUrl) {
    return <PdfViewer url={signedUrl} target={target} onError={handlePdfError} />
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="flex items-center gap-2 border-b border-line bg-surface-card px-4 py-2 text-body-sm font-normal text-content-secondary">
        <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
        {pdfFailed ? 'PDF preview unavailable — showing extracted text.' : 'Showing extracted text.'}
      </p>
      {text ? (
        <TextViewer contractText={text} target={target} />
      ) : textError ? (
        <p role="alert" className="p-6 text-body-lg text-red-700">
          {textError}
        </p>
      ) : (
        <div className="flex flex-1 items-center justify-center gap-2 text-content-secondary">
          <Spinner label="Loading text" />
        </div>
      )}
    </div>
  )
}
