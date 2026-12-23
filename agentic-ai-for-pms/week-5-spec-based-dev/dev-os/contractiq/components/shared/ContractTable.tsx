import Link from 'next/link'
import { ContractRowActions } from '@/components/shared/ContractRowActions'
import { SortHeader } from '@/components/shared/SortHeader'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Badge } from '@/components/ui/Badge'
import { formatDate } from '@/lib/utils/format'
import type { SORT_COLUMNS } from '@/lib/utils/validation'
import type { ContractSummary } from '@/types/api'

const STUCK_MS = 5 * 60 * 1000

function hrefFor(contract: ContractSummary): string {
  return contract.status === 'uploaded' ? `/dashboard/upload?contract=${contract.id}` : `/dashboard/contracts/${contract.id}`
}

export function ContractTable({
  contracts,
  sort,
  order,
}: {
  contracts: ContractSummary[]
  sort: (typeof SORT_COLUMNS)[number]
  order: 'asc' | 'desc'
}) {
  const now = Date.now()
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface-card">
      <table className="w-full min-w-[34rem] border-collapse text-left">
        <caption className="sr-only">Your contracts</caption>
        <thead className="border-b border-line bg-surface-page">
          <tr>
            <SortHeader label="Name" column="name" sort={sort} order={order} className="px-4 py-3" />
            <SortHeader label="Type" column="contract_type" sort={sort} order={order} className="px-4 py-3" />
            <SortHeader label="Status" column="status" sort={sort} order={order} className="px-4 py-3" />
            <th scope="col" className="hidden px-4 py-3 text-body-sm font-semibold text-content-secondary sm:table-cell">
              Pages
            </th>
            <SortHeader label="Uploaded" column="created_at" sort={sort} order={order} className="px-4 py-3" />
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((contract) => {
            const stuck = contract.status === 'processing' && now - new Date(contract.updated_at).getTime() > STUCK_MS
            return (
              <tr key={contract.id} className="border-b border-line last:border-b-0 hover:bg-surface-page">
                <td className="max-w-[18rem] px-4 py-3">
                  <Link
                    href={hrefFor(contract)}
                    title={contract.name}
                    className="block truncate text-body-lg text-content-primary hover:text-brand"
                  >
                    {contract.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge>{contract.contract_type}</Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={contract.status} />
                    {stuck ? (
                      <Link href={hrefFor(contract)} className="text-body-sm font-medium text-red-700 underline">
                        Stuck — retry
                      </Link>
                    ) : null}
                  </div>
                </td>
                <td className="hidden px-4 py-3 text-body-sm font-normal tabular-nums text-content-secondary sm:table-cell">
                  {contract.page_count}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-body-sm font-normal text-content-secondary">
                  {formatDate(contract.created_at)}
                </td>
                <td className="px-4 py-2 text-right">
                  <ContractRowActions contract={{ id: contract.id, name: contract.name }} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
