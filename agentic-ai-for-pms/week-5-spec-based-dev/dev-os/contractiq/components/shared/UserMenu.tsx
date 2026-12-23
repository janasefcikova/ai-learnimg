'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { fetchJson } from '@/lib/utils/fetch-json'

export function UserMenu({ email }: { email: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    try {
      await fetchJson('/api/auth/logout', { method: 'POST' }, { redirectOn401: false })
    } finally {
      router.push('/login')
      router.refresh()
    }
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-[16rem] truncate text-body-sm text-content-secondary sm:block" title={email}>
        {email}
      </span>
      <Button variant="secondary" size="sm" onClick={signOut} loading={pending}>
        <LogOut aria-hidden="true" className="h-4 w-4" />
        Sign out
      </Button>
    </div>
  )
}
