import type { LucideIcon } from 'lucide-react'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-card bg-surface-subtle text-content-secondary">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
      <h2 className="text-h5 text-content-primary">{title}</h2>
      {description ? <p className="max-w-md text-body-lg font-normal text-content-secondary">{description}</p> : null}
      {action}
    </div>
  )
}
