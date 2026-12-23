import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Tooltip } from '@/components/ui/Tooltip'

export function EditedBadge({ originalValue }: { originalValue: string | null }) {
  const tip = originalValue ? `Edited by you. Original AI value: ${originalValue}` : 'Edited by you.'
  return (
    <Tooltip content={tip} align="start">
      <span tabIndex={0} className="rounded-badge">
        <Badge tone="brand">
          <Pencil aria-hidden="true" className="h-3 w-3" />
          Edited
        </Badge>
        <span className="sr-only">{tip}</span>
      </span>
    </Tooltip>
  )
}
