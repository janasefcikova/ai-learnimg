'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { createClient } from '@/lib/supabase/client'

const COOLDOWN_SECONDS = 60

export function CheckEmailNotice({ email }: { email: string }) {
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  async function resend() {
    setSending(true)
    setMessage(null)
    const supabase = createClient()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    setSending(false)
    if (error) {
      setMessage("We couldn't resend the email. Please try again shortly.")
      return
    }
    setMessage('Confirmation email sent.')
    setCooldown(COOLDOWN_SECONDS)
  }

  return (
    <div className="flex flex-col gap-4 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-brand-subtle text-brand">
        <MailCheck aria-hidden="true" className="h-6 w-6" />
      </span>
      <h1 className="text-h5 text-content-primary">Check your email</h1>
      <p className="text-body-lg font-normal text-content-secondary">
        We sent a confirmation link to <span className="font-medium text-content-primary">{email}</span>. Open it to finish creating your account.
      </p>
      <Button variant="secondary" onClick={resend} loading={sending} disabled={cooldown > 0}>
        {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend email'}
      </Button>
      <p role="status" className="min-h-[1.125rem] text-body-sm text-content-secondary">
        {message}
      </p>
      <Link href="/login" className="text-body-lg text-brand hover:text-brand-hover">
        Back to sign in
      </Link>
    </div>
  )
}
