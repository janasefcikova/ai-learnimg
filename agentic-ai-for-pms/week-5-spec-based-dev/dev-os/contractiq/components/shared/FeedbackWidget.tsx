'use client'

import { useState } from 'react'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { cn } from '@/lib/utils/cn'
import { errorMessage, fetchJson, jsonInit } from '@/lib/utils/fetch-json'
import type { FeedbackState } from '@/types/api'
import type { Rating } from '@/types/database'

export function FeedbackWidget({ contractId, initial }: { contractId: string; initial: FeedbackState | null }) {
  const [rating, setRating] = useState<Rating | null>(initial?.rating ?? null)
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!rating) return
    setStatus('submitting')
    setError(null)
    try {
      await fetchJson('/api/feedback', jsonInit('POST', { contract_id: contractId, rating, comment: comment.trim() || undefined }))
      setStatus('success')
    } catch (caught) {
      setError(errorMessage(caught, "Couldn't send feedback. Try again."))
      setStatus('error')
    }
  }

  const option = (value: Rating, label: string, Icon: typeof ThumbsUp) => (
    <button
      type="button"
      aria-pressed={rating === value}
      onClick={() => {
        setRating(value)
        setStatus('idle')
      }}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-button border px-3 text-body-lg transition-colors duration-fast',
        rating === value ? 'border-brand bg-brand-subtle text-primary-700' : 'border-line bg-surface-card text-content-primary hover:bg-surface-subtle'
      )}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label}
    </button>
  )

  return (
    <section aria-label="Feedback" className="flex flex-col gap-3 border-t border-line bg-surface-card p-4">
      <h3 className="text-body-lg font-semibold text-content-primary">Were the extracted terms accurate?</h3>
      <div className="flex gap-2">
        {option('up', 'Yes', ThumbsUp)}
        {option('down', 'No', ThumbsDown)}
      </div>
      {rating ? (
        <>
          <Textarea
            aria-label="Optional comment"
            value={comment}
            onChange={(event) => {
              setComment(event.target.value)
              setStatus('idle')
            }}
            maxLength={1000}
            placeholder="Anything we should know? (optional)"
          />
          <div className="flex items-center gap-3">
            <Button size="sm" onClick={submit} loading={status === 'submitting'}>
              Submit feedback
            </Button>
            {status === 'success' ? (
              <p role="status" className="text-body-sm font-medium text-green-700">
                Thanks for your feedback
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="text-body-sm font-medium text-red-700">
                {error}
              </p>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  )
}
