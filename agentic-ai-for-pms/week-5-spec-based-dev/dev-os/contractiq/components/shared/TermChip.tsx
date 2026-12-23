import { X } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils/cn'

export function TermChip({ label, custom, onRemove }: { label: string; custom?: boolean; onRemove?: () => void }) {
  return (
    <li
      className={cn(
        'inline-flex items-center gap-2 rounded-badge border px-2 py-1 text-body-sm font-medium',
        custom ? 'border-primary-200 bg-brand-subtle text-primary-700' : 'border-line bg-surface-subtle text-grey-700'
      )}
    >
      {label}
      {custom ? <Badge tone="brand">Custom</Badge> : null}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="rounded-badge p-0.5 text-content-secondary transition-colors duration-fast hover:bg-surface-card hover:text-content-primary"
        >
          <X aria-hidden="true" className="h-3 w-3" />
        </button>
      ) : null}
    </li>
  )
}
