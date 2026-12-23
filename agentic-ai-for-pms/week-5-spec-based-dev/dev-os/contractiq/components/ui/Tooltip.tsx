import { cn } from '@/lib/utils/cn'

/** CSS-only tooltip: shows on hover and on keyboard focus of the wrapped control. */
export function Tooltip({
  content,
  children,
  className,
  align = 'center',
}: {
  content: string
  children: React.ReactNode
  className?: string
  align?: 'center' | 'start'
}) {
  return (
    <span className={cn('group relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute bottom-full z-20 mb-1 hidden w-max max-w-xs rounded-button bg-grey-900 px-2 py-1 text-body-sm font-normal text-content-inverse group-focus-within:block group-hover:block',
          align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
        )}
      >
        {content}
      </span>
    </span>
  )
}
