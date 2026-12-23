'use client'

import { useMemo, useRef } from 'react'
import { splitPages } from '@/lib/contracts/text-pages'
import { useTargetPage, type PageTarget } from '@/lib/hooks/useTargetPage'
import { cn } from '@/lib/utils/cn'

export function TextViewer({ contractText, target }: { contractText: string; target: PageTarget | null }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pages = useMemo(() => splitPages(contractText), [contractText])
  const highlighted = useTargetPage(containerRef, target)

  return (
    <div ref={containerRef} className="min-h-0 flex-1 overflow-auto bg-surface-subtle p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {pages.map(({ page, text }) => (
          <section
            key={page}
            id={`page-${page}`}
            data-page={page}
            aria-label={`Page ${page}`}
            className={cn(
              'rounded-card border border-line bg-surface-card p-4 transition-shadow duration-fast',
              highlighted === page ? 'ring-2 ring-brand' : null
            )}
          >
            <h3 className="mb-2 text-body-sm font-semibold uppercase tracking-wide text-content-secondary">Page {page}</h3>
            <p className="whitespace-pre-wrap break-words text-body-lg font-normal text-content-primary">{text || 'This page has no extractable text.'}</p>
          </section>
        ))}
      </div>
      <p className="sr-only" role="status">
        {highlighted ? `Showing page ${highlighted}` : ''}
      </p>
    </div>
  )
}
