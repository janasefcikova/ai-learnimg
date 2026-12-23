import { Badge, type BadgeTone } from '@/components/ui/Badge'
import type { ContractStatus } from '@/types/database'

const CONFIG: Record<ContractStatus, { label: string; tone: BadgeTone }> = {
  uploaded: { label: 'Uploaded', tone: 'neutral' },
  processing: { label: 'Processing', tone: 'brand' },
  completed: { label: 'Completed', tone: 'success' },
  error: { label: 'Error', tone: 'danger' },
}

export function StatusBadge({ status }: { status: ContractStatus }) {
  const { label, tone } = CONFIG[status]
  return <Badge tone={tone}>{label}</Badge>
}
