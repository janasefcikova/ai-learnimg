import { Skeleton } from '@/components/ui/Skeleton'

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6" aria-busy="true">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 mb-6 h-5 w-96 max-w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="mt-6 h-48 w-full" />
    </div>
  )
}
