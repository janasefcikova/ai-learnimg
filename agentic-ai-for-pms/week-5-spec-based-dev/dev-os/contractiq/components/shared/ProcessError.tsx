import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function ProcessError({ message, onRetry, retrying }: { message: string; onRetry: () => void; retrying?: boolean }) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-card border border-red-200 bg-danger-subtle p-4">
      <div className="flex items-start gap-2 text-red-700">
        <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <p className="text-body-lg">{message}</p>
      </div>
      <Button variant="secondary" onClick={onRetry} loading={retrying} className="self-start">
        Try again
      </Button>
    </div>
  )
}
