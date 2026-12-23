'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/shared/ErrorState'

export default function ContractError({ reset }: { error: Error; reset: () => void }) {
  return (
    <ErrorState
      message="We couldn't load this contract. Please try again."
      action={
        <div className="flex gap-2">
          <Button onClick={reset}>Try again</Button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-button border border-line bg-surface-card px-4 text-body-lg text-content-primary hover:bg-surface-subtle"
          >
            Back to dashboard
          </Link>
        </div>
      }
    />
  )
}
