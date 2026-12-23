import { AlertTriangle } from 'lucide-react'

export function ErrorState({
  title = 'Something went wrong',
  message,
  action,
}: {
  title?: string
  message: string
  action?: React.ReactNode
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-card bg-danger-subtle text-red-700">
        <AlertTriangle aria-hidden="true" className="h-6 w-6" />
      </span>
      <h2 className="text-h5 text-content-primary">{title}</h2>
      <p className="max-w-md text-body-lg font-normal text-content-secondary">{message}</p>
      {action}
    </div>
  )
}
