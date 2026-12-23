import { Download } from 'lucide-react'

export function ExportMenu({ contractId, disabled }: { contractId: string; disabled?: boolean }) {
  if (disabled) {
    return (
      <span className="inline-flex h-8 cursor-not-allowed items-center gap-1 rounded-button border border-line bg-surface-subtle px-3 text-body-sm font-medium text-content-disabled">
        <Download aria-hidden="true" className="h-4 w-4" />
        Export
      </span>
    )
  }
  return (
    <details className="relative">
      <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1 rounded-button border border-line bg-surface-card px-3 text-body-sm font-medium text-content-primary transition-colors duration-fast hover:bg-surface-subtle">
        <Download aria-hidden="true" className="h-4 w-4" />
        Export
      </summary>
      <div className="absolute right-0 z-20 mt-1 flex w-36 flex-col rounded-card border border-line bg-surface-card p-1 shadow-md">
        <a
          href={`/api/contracts/${contractId}/export?format=csv`}
          download
          className="rounded-button px-3 py-2 text-body-sm font-medium text-content-primary hover:bg-surface-subtle"
        >
          CSV
        </a>
        <a
          href={`/api/contracts/${contractId}/export?format=pdf`}
          download
          className="rounded-button px-3 py-2 text-body-sm font-medium text-content-primary hover:bg-surface-subtle"
        >
          PDF report
        </a>
      </div>
    </details>
  )
}
