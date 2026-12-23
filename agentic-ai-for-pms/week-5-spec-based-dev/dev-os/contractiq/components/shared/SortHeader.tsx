import Link from 'next/link'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { SORT_COLUMNS } from '@/lib/utils/validation'

type SortKey = (typeof SORT_COLUMNS)[number]

export function SortHeader({
  label,
  column,
  sort,
  order,
  className,
}: {
  label: string
  column: SortKey
  sort: SortKey
  order: 'asc' | 'desc'
  className?: string
}) {
  const active = sort === column
  const nextOrder = active && order === 'asc' ? 'desc' : 'asc'
  const ariaSort = active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'

  return (
    <th scope="col" aria-sort={ariaSort} className={className}>
      <Link
        href={`/dashboard?sort=${column}&order=${nextOrder}`}
        className="inline-flex items-center gap-1 rounded-button text-body-sm font-semibold text-content-secondary hover:text-content-primary"
      >
        {label}
        {active ? order === 'asc' ? <ArrowUp aria-hidden="true" className="h-3 w-3" /> : <ArrowDown aria-hidden="true" className="h-3 w-3" /> : null}
      </Link>
    </th>
  )
}
