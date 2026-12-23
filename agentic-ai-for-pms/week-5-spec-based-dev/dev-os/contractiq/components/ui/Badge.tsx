import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger'

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-surface-subtle text-content-secondary',
  brand: 'border-primary-200 bg-brand-subtle text-primary-700',
  success: 'border-green-200 bg-success-subtle text-green-700',
  warning: 'border-yellow-200 bg-warning-subtle text-yellow-800',
  danger: 'border-red-200 bg-danger-subtle text-red-700',
}

export function Badge({
  tone = 'neutral',
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-badge border px-2 py-0.5 text-body-sm font-medium',
        TONES[tone],
        className
      )}
      {...rest}
    />
  )
}
