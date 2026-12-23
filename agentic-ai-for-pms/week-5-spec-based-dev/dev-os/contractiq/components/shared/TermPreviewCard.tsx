'use client'

import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { TermChip } from '@/components/shared/TermChip'
import { STANDARD_TERMS } from '@/lib/contracts/terms-catalog'
import { MAX_CUSTOM_TERMS } from '@/lib/contracts/custom-terms'
import type { CustomTermsState } from '@/lib/hooks/useCustomTerms'
import type { ContractType } from '@/types/database'

export function TermPreviewCard({
  contractType,
  custom,
  onProcess,
  processing,
}: {
  contractType: ContractType
  custom: CustomTermsState
  onProcess: () => void
  processing: boolean
}) {
  function submit(event: FormEvent) {
    event.preventDefault()
    custom.add()
  }

  return (
    <section aria-label="Key terms to extract" className="flex flex-col gap-4">
      <div>
        <h2 className="text-h5 text-content-primary">Terms we will look for</h2>
        <p className="mt-1 text-body-sm font-normal text-content-secondary">
          Standard {contractType} terms are always included. Add up to {MAX_CUSTOM_TERMS} of your own.
        </p>
      </div>

      <ul className="flex flex-wrap gap-2">
        {STANDARD_TERMS[contractType].map((term) => (
          <TermChip key={term} label={term} />
        ))}
        {custom.terms.map((term) => (
          <TermChip key={term} label={term} custom onRemove={processing ? undefined : () => custom.remove(term)} />
        ))}
      </ul>

      {custom.terms.length === 0 && !custom.adding ? (
        <p className="text-body-sm font-normal text-content-secondary">Looking for something specific? Add your own key term.</p>
      ) : null}

      {custom.adding ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Input
              aria-label="Custom key term"
              aria-invalid={custom.error ? true : undefined}
              value={custom.draft}
              onChange={(event) => custom.setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') custom.cancel()
              }}
              placeholder="e.g. Non-compete radius"
              maxLength={80}
              disabled={processing}
              autoFocus
            />
            <Button type="submit" variant="secondary" disabled={processing}>
              Add
            </Button>
            <Button type="button" variant="ghost" onClick={custom.cancel} disabled={processing}>
              Cancel
            </Button>
          </div>
          {custom.error ? (
            <p role="alert" className="text-body-sm text-red-700">
              {custom.error}
            </p>
          ) : null}
        </form>
      ) : (
        <div className="flex flex-col items-start gap-1">
          <Button variant="secondary" onClick={() => custom.setAdding(true)} disabled={!custom.canAdd || processing}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add Key Term
          </Button>
          {!custom.canAdd ? (
            <p className="text-body-sm font-normal text-content-secondary">You can add up to {MAX_CUSTOM_TERMS} custom terms.</p>
          ) : null}
        </div>
      )}

      <Button onClick={onProcess} loading={processing} className="self-start">
        Process Contract
      </Button>
    </section>
  )
}
