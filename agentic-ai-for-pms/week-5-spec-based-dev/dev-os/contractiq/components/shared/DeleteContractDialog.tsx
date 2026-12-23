'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { ApiClientError, errorMessage, fetchJson } from '@/lib/utils/fetch-json'

export function DeleteContractDialog({
  contract,
  open,
  onClose,
  onDeleted,
}: {
  contract: { id: string; name: string }
  open: boolean
  onClose: () => void
  onDeleted: () => void
}) {
  const toast = useToast()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setDeleting(true)
    setError(null)
    try {
      await fetchJson(`/api/contracts/${contract.id}`, { method: 'DELETE' })
    } catch (caught) {
      // A contract that is already gone counts as deleted.
      if (!(caught instanceof ApiClientError && caught.status === 404)) {
        setError(errorMessage(caught))
        setDeleting(false)
        return
      }
    }
    setDeleting(false)
    toast.push('Contract deleted', 'success')
    onClose()
    onDeleted()
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!deleting) onClose()
      }}
      title="Delete this contract?"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} loading={deleting}>
            Delete
          </Button>
        </>
      }
    >
      <p>
        Delete <span className="font-medium text-content-primary">{contract.name}</span>? This permanently removes the contract, its key
        terms, chat history and feedback. This cannot be undone.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-body-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </Dialog>
  )
}
