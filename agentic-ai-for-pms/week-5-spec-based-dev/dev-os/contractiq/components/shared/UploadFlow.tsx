'use client'

import { useRouter } from 'next/navigation'
import { FileText, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { ContractTypeSelect } from '@/components/shared/ContractTypeSelect'
import { FileDropzone } from '@/components/shared/FileDropzone'
import { ProcessError } from '@/components/shared/ProcessError'
import { ProcessProgress } from '@/components/shared/ProcessProgress'
import { TermPreviewCard } from '@/components/shared/TermPreviewCard'
import { useCustomTerms } from '@/lib/hooks/useCustomTerms'
import { useProcess } from '@/lib/hooks/useProcess'
import { useUpload } from '@/lib/hooks/useUpload'
import type { UploadResponse } from '@/types/api'

function ReadyPanel({ contract, onReplace }: { contract: UploadResponse; onReplace: () => void }) {
  const router = useRouter()
  const custom = useCustomTerms(contract.contract_type)
  const process = useProcess(contract.id)
  const busy = process.phase === 'analysing' || process.phase === 'compiling' || process.phase === 'done'

  async function start() {
    const ok = await process.run(custom.terms)
    if (ok) {
      router.push(`/dashboard/contracts/${contract.id}`)
      router.refresh()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3 rounded-card border border-line bg-surface-card p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-surface-subtle text-content-secondary">
          <FileText aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body-lg text-content-primary" title={contract.name}>
            {contract.name}
          </p>
          <p className="text-body-sm font-normal text-content-secondary">
            {contract.contract_type} · {contract.page_count} {contract.page_count === 1 ? 'page' : 'pages'}
          </p>
        </div>
        <Badge tone="success">Text extracted</Badge>
        {!busy ? (
          <Button variant="ghost" size="sm" onClick={onReplace}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Replace
          </Button>
        ) : null}
      </div>

      {busy ? (
        <section aria-label="Processing" className="flex flex-col gap-3">
          <h2 className="text-h5 text-content-primary">Reviewing your contract</h2>
          <ProcessProgress phase={process.phase} />
        </section>
      ) : (
        <>
          {process.error ? <ProcessError message={process.error} onRetry={start} /> : null}
          <TermPreviewCard contractType={contract.contract_type} custom={custom} onProcess={start} processing={false} />
        </>
      )}
    </div>
  )
}

export function UploadFlow({ initialContract }: { initialContract: UploadResponse | null }) {
  const upload = useUpload(initialContract)
  const uploading = upload.phase === 'uploading'

  if (upload.phase === 'ready' && upload.contract) {
    return <ReadyPanel key={upload.contract.id} contract={upload.contract} onReplace={upload.reset} />
  }

  return (
    <div className="flex flex-col gap-6">
      <ContractTypeSelect value={upload.contractType} onChange={upload.setContractType} disabled={uploading} />

      {uploading ? (
        <div
          role="status"
          className="flex flex-col items-center gap-3 rounded-card border border-line bg-surface-card px-6 py-12 text-center"
        >
          <Spinner className="h-8 w-8 text-brand" />
          <p className="text-body-lg text-content-primary">Extracting text from your PDF…</p>
          <p className="text-body-sm font-normal text-content-secondary">This usually takes a few seconds.</p>
        </div>
      ) : (
        <FileDropzone onFile={upload.upload} disabled={!upload.contractType} error={upload.error} />
      )}

      {!upload.contractType && !uploading ? (
        <p className="text-body-sm font-normal text-content-secondary">Choose a contract type to enable the upload.</p>
      ) : null}

      {upload.error ? (
        <p role="alert" className="rounded-button border border-red-200 bg-danger-subtle px-3 py-2 text-body-sm font-medium text-red-700">
          {upload.error}
        </p>
      ) : null}

      <p className="text-body-sm font-normal text-content-secondary">
        Your contract text is processed by OpenAI and is not used to train models.
      </p>
    </div>
  )
}
