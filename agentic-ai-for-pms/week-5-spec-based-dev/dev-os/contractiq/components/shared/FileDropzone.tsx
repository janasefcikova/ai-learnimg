'use client'

import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { UploadCloud } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export function FileDropzone({
  onFile,
  disabled,
  error,
}: {
  onFile: (file: File) => void
  disabled?: boolean
  error?: string | null
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function open() {
    if (!disabled) inputRef.current?.click()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open()
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-describedby="dropzone-help"
      onClick={open}
      onKeyDown={onKeyDown}
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-3 rounded-card border-2 border-dashed px-6 py-12 text-center transition-colors duration-fast',
        dragging ? 'border-brand bg-brand-subtle' : 'border-line bg-surface-subtle hover:border-line-strong',
        error ? 'border-danger bg-danger-subtle' : null,
        disabled ? 'cursor-not-allowed opacity-60' : null
      )}
    >
      <UploadCloud aria-hidden="true" className="h-8 w-8 text-content-secondary" />
      <p className="text-body-lg text-content-primary">{dragging ? 'Drop to upload' : 'Drag a PDF here or click to browse'}</p>
      <p id="dropzone-help" className="text-body-sm font-normal text-content-secondary">
        PDF only, up to 10 MB and 20 pages. Scanned PDFs are not supported yet.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </div>
  )
}
