'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { ProcessError } from '@/components/shared/ProcessError'
import { useProcess } from '@/lib/hooks/useProcess'
import type { ContractStatus } from '@/types/database'

const POLL_MS = 3000
const POLL_LIMIT_MS = 60_000

export function ProcessingNotice({
  contractId,
  status,
  errorMessage,
  customTerms,
}: {
  contractId: string
  status: ContractStatus
  errorMessage: string | null
  customTerms: string[]
}) {
  const router = useRouter()
  const { run, phase } = useProcess(contractId)
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (status !== 'processing') return
    const started = Date.now()
    const interval = setInterval(() => {
      if (Date.now() - started > POLL_LIMIT_MS) {
        clearInterval(interval)
        setTimedOut(true)
        return
      }
      router.refresh()
    }, POLL_MS)
    return () => clearInterval(interval)
  }, [status, router])

  async function retry() {
    const ok = await run(customTerms)
    if (ok) router.refresh()
  }

  if (status === 'error') {
    return (
      <div className="mx-auto w-full max-w-xl p-6">
        <ProcessError
          message={errorMessage ?? 'Processing failed. Please try again.'}
          onRetry={retry}
          retrying={phase === 'analysing' || phase === 'compiling'}
        />
      </div>
    )
  }

  if (status === 'uploaded') {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-3 p-6">
        <h2 className="text-h5 text-content-primary">This contract has not been processed yet</h2>
        <p className="text-body-lg font-normal text-content-secondary">Choose any custom terms and start the review.</p>
        <Link
          href={`/dashboard/upload?contract=${contractId}`}
          className="inline-flex h-10 items-center rounded-button bg-brand px-4 text-body-lg text-content-inverse transition-colors duration-fast hover:bg-brand-hover"
        >
          Continue
        </Link>
      </div>
    )
  }

  return (
    <div role="status" className="mx-auto flex w-full max-w-xl flex-col items-start gap-3 p-6">
      <div className="flex items-center gap-3">
        <Spinner className="h-6 w-6 text-brand" />
        <h2 className="text-h5 text-content-primary">Analysing your contract…</h2>
      </div>
      {timedOut ? (
        <>
          <p className="text-body-lg font-normal text-content-secondary">Still working — refresh to check again.</p>
          <Button variant="secondary" onClick={() => router.refresh()}>
            Refresh
          </Button>
        </>
      ) : (
        <p className="text-body-lg font-normal text-content-secondary">This page updates automatically when the results are ready.</p>
      )}
    </div>
  )
}
