import type { ContractStats } from '@/types/api'

export function StatCards({ stats }: { stats: ContractStats }) {
  const items = [
    { label: 'Contracts reviewed', value: stats.total },
    { label: 'NDAs', value: stats.nda },
    { label: 'MSAs', value: stats.msa },
  ]
  return (
    <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-card border border-line bg-surface-card">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1 px-4 py-4">
          <dt className="text-body-sm font-normal text-content-secondary">{item.label}</dt>
          <dd className="text-h4 tabular-nums text-content-primary">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
