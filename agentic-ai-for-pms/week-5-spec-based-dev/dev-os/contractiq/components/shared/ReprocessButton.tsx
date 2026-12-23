'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { useProcess } from '@/lib/hooks/useProcess'

export function ReprocessButton({ contractId, customTerms }: { contractId: string; customTerms: string[] }) {
  const router = useRouter()
  const toast = useToast()
  const { run, phase } = useProcess(contractId)
  const [open, setOpen] = useState(false)
  const running = phase === 'analysing' || phase === 'compiling'

  async function confirm() {
    const ok = await run(customTerms)
    setOpen(false)
    if (ok) {
      toast.push('Contract re-processed', 'success')
      router.refresh()
    } else {
      toast.push("Couldn't re-process the contract. Try again.", 'error')
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} loading={running}>
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        Re-process
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          if (!running) setOpen(false)
        }}
        title="Re-process this contract?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={running}>
              Cancel
            </Button>
            <Button onClick={confirm} loading={running}>
              Re-process
            </Button>
          </>
        }
      >
        <p>Re-processing replaces all key terms, including any edits you made.</p>
      </Dialog>
    </>
  )
}
