'use client'

import { useEffect, useId, useRef } from 'react'

/** Modal built on the native <dialog>: focus trap, Esc to close and focus return come from the platform. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="w-full max-w-md rounded-modal border border-line bg-surface-card p-0 text-content-primary shadow-xl backdrop:bg-grey-900/50"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 id={titleId} className="text-h5 text-content-primary">
          {title}
        </h2>
        <div className="text-body-lg font-normal text-content-secondary">{children}</div>
        <div className="flex justify-end gap-2">{footer}</div>
      </div>
    </dialog>
  )
}
