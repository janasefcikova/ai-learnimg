'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useToast } from '@/components/ui/Toast'
import { ChatPanel } from '@/components/shared/ChatPanel'
import { DeleteContractDialog } from '@/components/shared/DeleteContractDialog'
import { Disclaimer } from '@/components/shared/Disclaimer'
import { DocumentPane } from '@/components/shared/DocumentPane'
import { KeyTermsPanel } from '@/components/shared/KeyTermsPanel'
import { ProcessingNotice } from '@/components/shared/ProcessingNotice'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { cn } from '@/lib/utils/cn'
import { errorMessage, fetchJson, jsonInit } from '@/lib/utils/fetch-json'
import { formatBytes } from '@/lib/utils/format'
import type { PageTarget } from '@/lib/hooks/useTargetPage'
import type { ContractDetail, KeyTerm } from '@/types/api'

type Tab = 'document' | 'terms' | 'chat'

const TABS: { id: Tab; label: string; desktopHidden?: boolean }[] = [
  { id: 'document', label: 'Document', desktopHidden: true },
  { id: 'terms', label: 'Key terms' },
  { id: 'chat', label: 'Chat' },
]

export function ResultsLayout({ detail }: { detail: ContractDetail }) {
  const router = useRouter()
  const toast = useToast()
  const { contract, customTerms, signedUrl, contractText, feedback, messages } = detail
  const [terms, setTerms] = useState<KeyTerm[]>(detail.terms)
  const [tab, setTab] = useState<Tab>('terms')
  const [target, setTarget] = useState<PageTarget | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Server data is the source of truth after a refresh (re-process, retry).
  const [syncedTerms, setSyncedTerms] = useState(detail.terms)
  if (syncedTerms !== detail.terms) {
    setSyncedTerms(detail.terms)
    setTerms(detail.terms)
  }

  const selectPage = useCallback((page: number) => {
    setTarget({ page, nonce: Date.now() })
    // Below the lg breakpoint the document is its own tab.
    if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches) setTab('document')
  }, [])

  const saveValue = useCallback(
    async (termId: string, value: string) => {
      try {
        const { term } = await fetchJson<{ term: KeyTerm }>(`/api/terms/${termId}`, jsonInit('PATCH', { value }))
        setTerms((current) => current.map((item) => (item.id === termId ? term : item)))
      } catch (caught) {
        toast.push(errorMessage(caught, "Couldn't save your change. Try again."), 'error')
        throw caught
      }
    },
    [toast]
  )

  const completed = contract.status === 'completed'

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className="rounded-button p-2 text-content-secondary transition-colors duration-fast hover:bg-surface-subtle hover:text-content-primary"
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-h5 text-content-primary" title={contract.name}>
              {contract.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge>{contract.contract_type}</Badge>
              <StatusBadge status={contract.status} />
              <span className="text-body-sm font-normal text-content-secondary">
                {contract.page_count} {contract.page_count === 1 ? 'page' : 'pages'} · {formatBytes(contract.file_size_bytes)}
              </span>
            </div>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(true)}>
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          Delete
        </Button>
      </div>

      {completed ? (
        <div className="flex min-h-0 flex-col overflow-hidden rounded-card border border-line bg-surface-card h-[75dvh] min-h-[28rem] lg:h-[calc(100dvh-13rem)] lg:min-h-[32rem]">
          <div role="tablist" aria-label="Results sections" className="flex border-b border-line bg-surface-card lg:hidden">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                id={`tab-${id}`}
                role="tab"
                type="button"
                aria-selected={tab === id}
                aria-controls={`panel-${id}`}
                onClick={() => setTab(id)}
                className={cn(
                  'flex-1 border-b-2 px-4 py-3 text-body-lg transition-colors duration-fast',
                  tab === id ? 'border-brand text-brand' : 'border-transparent text-content-secondary hover:text-content-primary'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex min-h-[28rem] flex-1 flex-col lg:min-h-0 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <section
              id="panel-document"
              role="tabpanel"
              aria-labelledby="tab-document"
              aria-label="Document"
              className={cn('min-h-0 flex-1 flex-col lg:flex lg:border-r lg:border-line', tab === 'document' ? 'flex' : 'hidden')}
            >
              <DocumentPane contractId={contract.id} signedUrl={signedUrl} contractText={contractText} target={target} />
            </section>

            <section
              aria-label="Analysis"
              className={cn('min-h-0 flex-1 flex-col lg:flex', tab === 'document' ? 'hidden' : 'flex')}
            >
              <div role="tablist" aria-label="Analysis views" className="hidden border-b border-line bg-surface-card lg:flex">
                {TABS.filter((item) => item.desktopHidden !== true).map(({ id, label }) => (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={tab === id || (tab === 'document' && id === 'terms')}
                    onClick={() => setTab(id)}
                    className={cn(
                      'border-b-2 px-4 py-3 text-body-lg transition-colors duration-fast',
                      tab === id || (tab === 'document' && id === 'terms')
                        ? 'border-brand text-brand'
                        : 'border-transparent text-content-secondary hover:text-content-primary'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === 'chat' ? (
                <div id="panel-chat" role="tabpanel" aria-labelledby="tab-chat" className="flex min-h-0 flex-1 flex-col">
                  <ChatPanel contractId={contract.id} status={contract.status} initialMessages={messages} onCitationClick={selectPage} />
                </div>
              ) : (
                <div id="panel-terms" role="tabpanel" aria-labelledby="tab-terms" className="flex min-h-0 flex-1 flex-col">
                  <KeyTermsPanel
                    contractId={contract.id}
                    terms={terms}
                    customTerms={customTerms}
                    feedback={feedback}
                    onSelectPage={selectPage}
                    onSaveValue={saveValue}
                  />
                </div>
              )}
            </section>
          </div>
          <Disclaimer />
        </div>
      ) : (
        <div className="rounded-card border border-line bg-surface-card">
          <ProcessingNotice
            contractId={contract.id}
            status={contract.status}
            errorMessage={contract.error_message}
            customTerms={customTerms}
          />
          <Disclaimer />
        </div>
      )}

      <DeleteContractDialog
        contract={{ id: contract.id, name: contract.name }}
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          router.push('/dashboard')
          router.refresh()
        }}
      />
    </div>
  )
}
