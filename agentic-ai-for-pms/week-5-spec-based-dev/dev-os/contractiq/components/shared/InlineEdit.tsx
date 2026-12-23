'use client'

import { useState, type KeyboardEvent } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { errorMessage } from '@/lib/utils/fetch-json'

export function InlineEdit({
  termName,
  value,
  onSave,
}: {
  termName: string
  value: string
  onSave: (value: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function start() {
    setDraft(value)
    setError(null)
    setEditing(true)
  }

  function cancel() {
    setEditing(false)
    setError(null)
  }

  async function save() {
    const next = draft.trim()
    if (!next) {
      setError('Value cannot be empty.')
      return
    }
    if (next === value) {
      cancel()
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave(next)
      setEditing(false)
    } catch (caught) {
      setError(errorMessage(caught, "Couldn't save your change. Try again."))
    } finally {
      setSaving(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape') cancel()
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void save()
    }
  }

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-body-lg font-normal text-content-primary">{value}</p>
        <button
          type="button"
          onClick={start}
          aria-label={`Edit value for ${termName}`}
          className="shrink-0 rounded-button p-1.5 text-content-secondary transition-colors duration-fast hover:bg-surface-subtle hover:text-content-primary"
        >
          <Pencil aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        aria-label={`Value for ${termName}`}
        aria-invalid={error ? true : undefined}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={2000}
        disabled={saving}
        autoFocus
        className="border-brand bg-surface-page"
      />
      {error ? (
        <p role="alert" className="text-body-sm text-red-700">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button size="sm" onClick={save} loading={saving}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={cancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
