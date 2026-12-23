import { AlertTriangle, CheckCircle2, CircleDot } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Tooltip } from '@/components/ui/Tooltip'
import { confidenceLevel } from '@/lib/utils/format'

export const LOW_CONFIDENCE_TIP = 'Low confidence — we recommend verifying this in the document directly.'

export function ConfidenceBadge({ score, onInspect }: { score: number; onInspect?: () => void }) {
  const level = confidenceLevel(score)
  const rounded = Math.round(score)

  if (level === 'low') {
    return (
      <Tooltip content={LOW_CONFIDENCE_TIP} align="start">
        <button
          type="button"
          onClick={onInspect}
          aria-label={`Low confidence, ${rounded} percent. ${LOW_CONFIDENCE_TIP}`}
          className="rounded-badge"
        >
          <Badge tone="danger">
            <AlertTriangle aria-hidden="true" className="h-3 w-3" />
            Low · {rounded}%
          </Badge>
        </button>
      </Tooltip>
    )
  }

  return level === 'high' ? (
    <Badge tone="success">
      <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
      High · {rounded}%
    </Badge>
  ) : (
    <Badge tone="warning">
      <CircleDot aria-hidden="true" className="h-3 w-3" />
      Medium · {rounded}%
    </Badge>
  )
}
