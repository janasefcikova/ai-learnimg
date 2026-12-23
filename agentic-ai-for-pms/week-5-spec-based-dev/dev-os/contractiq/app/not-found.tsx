import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-page">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="That page does not exist, or you do not have access to it."
        action={
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-button bg-brand px-4 text-body-lg text-content-inverse transition-colors duration-fast hover:bg-brand-hover"
          >
            Go to dashboard
          </Link>
        }
      />
    </div>
  )
}
