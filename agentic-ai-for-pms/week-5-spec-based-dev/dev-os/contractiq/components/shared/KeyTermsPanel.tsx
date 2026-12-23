'use client'

import { ListChecks } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { ExportMenu } from '@/components/shared/ExportMenu'
import { FeedbackWidget } from '@/components/shared/FeedbackWidget'
import { ReprocessButton } from '@/components/shared/ReprocessButton'
import { TermRow } from '@/components/shared/TermRow'
import { confidenceLevel } from '@/lib/utils/format'
import type { FeedbackState, KeyTerm } from '@/types/api'

export function KeyTermsPanel({
  contractId,
  terms,
  customTerms,
  feedback,
  onSelectPage,
  onSaveValue,
}: {
  contractId: string
  terms: KeyTerm[]
  customTerms: string[]
  feedback: FeedbackState | null
  onSelectPage: (page: number) => void
  onSaveValue: (termId: string, value: string) => Promise<void>
}) {
  const lowCount = terms.filter((term) => confidenceLevel(term.confidence_score) === 'low').length

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-card px-4 py-3">
        <div>
          <p className="text-body-lg font-semibold text-content-primary">
            {terms.length} {terms.length === 1 ? 'key term' : 'key terms'}
          </p>
          {lowCount > 0 ? (
            <p className="text-body-sm font-normal text-red-700">
              {lowCount} low-confidence {lowCount === 1 ? 'term' : 'terms'} to verify
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <ExportMenu contractId={contractId} disabled={terms.length === 0} />
          <ReprocessButton contractId={contractId} customTerms={customTerms} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {terms.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No key terms were extracted"
            description="Try re-processing this contract to run the extraction again."
          />
        ) : (
          <ul aria-label="Key terms">
            {terms.map((term) => (
              <TermRow key={term.id} term={term} onSelectPage={onSelectPage} onSaveValue={onSaveValue} />
            ))}
          </ul>
        )}
        {terms.length > 0 ? <FeedbackWidget contractId={contractId} initial={feedback} /> : null}
      </div>
    </div>
  )
}
