'use client'

import { Badge } from '@/components/ui/Badge'
import { ConfidenceBadge } from '@/components/shared/ConfidenceBadge'
import { EditedBadge } from '@/components/shared/EditedBadge'
import { InlineEdit } from '@/components/shared/InlineEdit'
import { confidenceLevel } from '@/lib/utils/format'
import type { KeyTerm } from '@/types/api'

export function TermRow({
  term,
  onSelectPage,
  onSaveValue,
}: {
  term: KeyTerm
  onSelectPage: (page: number) => void
  onSaveValue: (termId: string, value: string) => Promise<void>
}) {
  const isLow = confidenceLevel(term.confidence_score) === 'low'

  return (
    <li className="flex flex-col gap-2 border-b border-line px-4 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-body-lg font-semibold text-content-primary">{term.term_name}</h3>
        {term.is_custom ? <Badge tone="brand">Custom</Badge> : null}
        {term.is_edited ? <EditedBadge originalValue={term.original_value} /> : null}
      </div>

      <InlineEdit termName={term.term_name} value={term.value} onSave={(value) => onSaveValue(term.id, value)} />

      <div className="flex flex-wrap items-center gap-3">
        {term.page_number ? (
          <button
            type="button"
            onClick={() => onSelectPage(term.page_number as number)}
            className="rounded-badge border border-line bg-surface-card px-2 py-0.5 text-body-sm font-medium text-brand transition-colors duration-fast hover:bg-brand-subtle"
          >
            Page {term.page_number}
          </button>
        ) : (
          <span className="rounded-badge border border-line bg-surface-subtle px-2 py-0.5 text-body-sm font-medium text-content-disabled">
            Page n/a
          </span>
        )}
        <ConfidenceBadge
          score={term.confidence_score}
          onInspect={isLow && term.page_number ? () => onSelectPage(term.page_number as number) : undefined}
        />
      </div>

      <details className="group">
        <summary className="inline-flex cursor-pointer select-none items-center text-body-sm font-medium text-content-secondary hover:text-content-primary">
          Why?
        </summary>
        {term.source_sentence ? (
          <blockquote className="mt-2 max-h-40 overflow-auto border-l-2 border-primary-200 pl-3 text-body-sm font-normal text-content-secondary">
            {term.source_sentence}
          </blockquote>
        ) : (
          <p className="mt-2 text-body-sm font-normal text-content-secondary">No source sentence was returned for this term.</p>
        )}
      </details>
    </li>
  )
}
