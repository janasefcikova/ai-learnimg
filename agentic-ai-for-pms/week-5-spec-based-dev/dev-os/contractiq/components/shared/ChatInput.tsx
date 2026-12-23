'use client'

import type { KeyboardEvent } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'

const LIMIT = 2000

export function ChatInput({
  value,
  onChange,
  onSubmit,
  disabled,
  pending,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  disabled?: boolean
  pending?: boolean
}) {
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (value.trim() && !disabled && !pending) onSubmit()
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end gap-2">
        <Textarea
          aria-label="Ask a question about this contract"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={LIMIT}
          rows={2}
          disabled={disabled || pending}
          placeholder={disabled ? 'Chat is available once the contract is processed.' : 'Ask about this contract…'}
          className="min-h-[3rem] flex-1 resize-none"
        />
        <Button onClick={onSubmit} disabled={disabled || !value.trim()} loading={pending} aria-label="Send question">
          <Send aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      <p className="flex justify-between text-body-sm font-normal text-content-secondary">
        <span>Enter to send · Shift+Enter for a new line</span>
        {value.length > 1800 ? (
          <span className="tabular-nums">
            {value.length}/{LIMIT}
          </span>
        ) : null}
      </p>
    </div>
  )
}
