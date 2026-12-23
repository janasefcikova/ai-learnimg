'use client'

import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/shared/ErrorState'

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState message="Something went wrong loading this page. Please try again." action={<Button onClick={reset}>Try again</Button>} />
}
