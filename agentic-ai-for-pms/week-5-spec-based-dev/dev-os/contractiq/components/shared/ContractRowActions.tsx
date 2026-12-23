'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DeleteContractDialog } from '@/components/shared/DeleteContractDialog'

export function ContractRowActions({ contract }: { contract: { id: string; name: string } }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button variant="ghost" size="sm" aria-label={`Delete ${contract.name}`} onClick={() => setOpen(true)}>
        <Trash2 aria-hidden="true" className="h-4 w-4" />
      </Button>
      <DeleteContractDialog contract={contract} open={open} onClose={() => setOpen(false)} onDeleted={() => router.refresh()} />
    </>
  )
}
