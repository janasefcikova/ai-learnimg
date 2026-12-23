'use client'

import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/shared/ErrorState'

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-page">
      <ErrorState message="An unexpected error occurred. Please try again." action={<Button onClick={reset}>Try again</Button>} />
    </div>
  )
}
