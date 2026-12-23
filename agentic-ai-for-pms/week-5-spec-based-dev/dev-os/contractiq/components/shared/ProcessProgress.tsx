import { Check, Circle } from 'lucide-react'
import { Spinner } from '@/components/ui/Spinner'
import type { ProcessPhase } from '@/lib/hooks/useProcess'

type StepState = 'done' | 'active' | 'pending'

function stepStates(phase: ProcessPhase): StepState[] {
  if (phase === 'analysing') return ['done', 'active', 'pending']
  if (phase === 'compiling') return ['done', 'done', 'active']
  if (phase === 'done') return ['done', 'done', 'done']
  return ['done', 'pending', 'pending']
}

const LABELS = ['Extracting text', 'Analysing with AI', 'Compiling results']

export function ProcessProgress({ phase }: { phase: ProcessPhase }) {
  const states = stepStates(phase)
  return (
    <ol aria-live="polite" aria-label="Processing progress" className="flex flex-col gap-3">
      {LABELS.map((label, index) => (
        <li key={label} className="flex items-center gap-3 text-body-lg text-content-primary">
          {states[index] === 'done' ? (
            <Check aria-hidden="true" className="h-5 w-5 text-green-600" />
          ) : states[index] === 'active' ? (
            <Spinner className="h-5 w-5 text-brand" />
          ) : (
            <Circle aria-hidden="true" className="h-5 w-5 text-grey-300" />
          )}
          <span className={states[index] === 'pending' ? 'text-content-disabled' : undefined}>
            {label}
            <span className="sr-only">{states[index] === 'done' ? ' (done)' : states[index] === 'active' ? ' (in progress)' : ' (waiting)'}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
